import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LoanStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateLoanDto } from './dto/create-loan.dto.js';
import type { QueryLoanDto } from './dto/query-loan.dto.js';
import type { ReturnLoanDto } from './dto/return-loan.dto.js';

export const LOAN_DURATION_DAYS = 7;
export const FINE_PER_BOOK_PER_DAY = 2000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface FineCalculationResult {
  lateDays: number;
  totalBooks: number;
  finePerBookPerDay: number;
  totalFine: number;
}

const LOAN_INCLUDE = {
  member: true,
  items: {
    include: {
      book: true,
    },
    orderBy: {
      id: 'asc' as const,
    },
  },
};

@Injectable()
export class LoansService {
  constructor(private readonly prisma: PrismaService) {}

  calculateFine(
    dueDate: Date,
    returnDate: Date,
    totalBooks: number,
  ): FineCalculationResult {
    const diffMs = returnDate.getTime() - dueDate.getTime();
    if (diffMs <= 0) {
      return {
        lateDays: 0,
        totalBooks,
        finePerBookPerDay: FINE_PER_BOOK_PER_DAY,
        totalFine: 0,
      };
    }

    const lateDays = Math.ceil(diffMs / MS_PER_DAY);
    const totalFine = lateDays * totalBooks * FINE_PER_BOOK_PER_DAY;

    return {
      lateDays,
      totalBooks,
      finePerBookPerDay: FINE_PER_BOOK_PER_DAY,
      totalFine,
    };
  }

  async create(dto: CreateLoanDto) {
    // Agregasi item bila bookId yang sama dikirim lebih dari sekali dalam satu request
    const quantityByBookId = new Map<number, number>();
    for (const item of dto.items) {
      if (item.quantity <= 0) {
        throw new BadRequestException(
          'Jumlah buku yang dipinjam harus lebih dari nol',
        );
      }
      const current = quantityByBookId.get(item.bookId) ?? 0;
      quantityByBookId.set(item.bookId, current + item.quantity);
    }

    // Urutkan bookId menaik agar penguncian baris (FOR UPDATE) selalu konsisten dan bebas deadlock
    const aggregatedItems = Array.from(quantityByBookId.entries())
      .sort(([a], [b]) => a - b)
      .map(([bookId, quantity]) => ({ bookId, quantity }));

    const bookIds = aggregatedItems.map((item) => item.bookId);

    const loanDate = dto.loanDate ? new Date(dto.loanDate) : new Date();
    const dueDate = new Date(
      loanDate.getTime() + LOAN_DURATION_DAYS * MS_PER_DAY,
    );

    return this.prisma.$transaction(async (tx) => {
      // 1. Pastikan anggota sudah terdaftar
      const member = await tx.member.findUnique({
        where: { id: dto.memberId },
      });

      if (!member) {
        throw new NotFoundException(
          `Anggota dengan ID ${dto.memberId} tidak ditemukan`,
        );
      }

      // 2. Kunci baris buku (SELECT ... FOR UPDATE) untuk mencegah race condition peminjaman bersamaan
      const lockedBooks = await tx.$queryRaw<
        Array<{ id: number; title: string; stock: number }>
      >(
        Prisma.sql`SELECT id, title, stock FROM books WHERE id IN (${Prisma.join(bookIds)}) ORDER BY id ASC FOR UPDATE`,
      );

      const bookMap = new Map(lockedBooks.map((book) => [book.id, book]));

      // 3. Validasi keberadaan dan ketersediaan stok tiap buku
      for (const item of aggregatedItems) {
        const book = bookMap.get(item.bookId);
        if (!book) {
          throw new NotFoundException(
            `Buku dengan ID ${item.bookId} tidak ditemukan`,
          );
        }

        if (book.stock <= 0) {
          throw new ConflictException(
            `Stok buku "${book.title}" (ID: ${book.id}) sedang kosong dan tidak dapat dipinjam`,
          );
        }

        if (book.stock < item.quantity) {
          throw new ConflictException(
            `Stok buku "${book.title}" (ID: ${book.id}) tidak mencukupi (tersedia: ${book.stock}, diminta: ${item.quantity})`,
          );
        }
      }

      // 4. Kurangi stok secara atomik dengan syarat stock >= quantity (proteksi ganda anti stok negatif)
      for (const item of aggregatedItems) {
        const book = bookMap.get(item.bookId)!;
        const updated = await tx.book.updateMany({
          where: {
            id: item.bookId,
            stock: { gte: item.quantity },
          },
          data: {
            stock: { decrement: item.quantity },
          },
        });

        if (updated.count !== 1) {
          throw new ConflictException(
            `Stok buku "${book.title}" tidak mencukupi karena transaksi bersamaan`,
          );
        }
      }

      // 5. Simpan transaksi peminjaman dan seluruh detail item
      return tx.loan.create({
        data: {
          memberId: dto.memberId,
          loanDate,
          dueDate,
          status: LoanStatus.BORROWED,
          totalFine: 0,
          items: {
            create: aggregatedItems.map((item) => ({
              bookId: item.bookId,
              quantity: item.quantity,
            })),
          },
        },
        include: LOAN_INCLUDE,
      });
    });
  }

  async findAll(query: QueryLoanDto) {
    const where: Prisma.LoanWhereInput = query.status
      ? { status: query.status }
      : {};

    return this.prisma.loan.findMany({
      where,
      include: LOAN_INCLUDE,
      orderBy: { id: 'desc' },
    });
  }

  async findOne(id: number) {
    const loan = await this.prisma.loan.findUnique({
      where: { id },
      include: LOAN_INCLUDE,
    });

    if (!loan) {
      throw new NotFoundException(
        `Transaksi peminjaman dengan ID ${id} tidak ditemukan`,
      );
    }

    return loan;
  }

  async findByMember(memberId: number) {
    const member = await this.prisma.member.findUnique({
      where: { id: memberId },
    });

    if (!member) {
      throw new NotFoundException(
        `Anggota dengan ID ${memberId} tidak ditemukan`,
      );
    }

    return this.prisma.loan.findMany({
      where: { memberId },
      include: LOAN_INCLUDE,
      orderBy: { id: 'desc' },
    });
  }

  async returnLoan(id: number, dto?: ReturnLoanDto) {
    return this.prisma.$transaction(async (tx) => {
      // 1. Kunci baris transaksi peminjaman agar tidak bisa dikembalikan dua kali secara bersamaan
      await tx.$queryRaw(
        Prisma.sql`SELECT id FROM loans WHERE id = ${id} FOR UPDATE`,
      );

      const loan = await tx.loan.findUnique({
        where: { id },
        include: {
          items: {
            orderBy: { bookId: 'asc' },
          },
        },
      });

      if (!loan) {
        throw new NotFoundException(
          `Transaksi peminjaman dengan ID ${id} tidak ditemukan`,
        );
      }

      // 2. Pastikan transaksi belum pernah dikembalikan
      if (loan.status === LoanStatus.RETURNED) {
        throw new ConflictException(
          `Transaksi peminjaman dengan ID ${id} sudah dikembalikan sebelumnya`,
        );
      }

      const returnDate = dto?.returnDate ? new Date(dto.returnDate) : new Date();

      if (returnDate.getTime() < loan.loanDate.getTime()) {
        throw new BadRequestException(
          'Tanggal pengembalian tidak boleh lebih awal dari tanggal peminjaman',
        );
      }

      // 3. Hitung total buku dan denda keterlambatan (Rp2.000 per buku per hari)
      const totalBooks = loan.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
      );
      const fineDetails = this.calculateFine(
        loan.dueDate,
        returnDate,
        totalBooks,
      );

      // 4. Kembalikan stok buku secara terurut
      for (const item of loan.items) {
        await tx.book.update({
          where: { id: item.bookId },
          data: {
            stock: { increment: item.quantity },
          },
        });
      }

      // 5. Perbarui status transaksi menjadi RETURNED
      const updatedLoan = await tx.loan.update({
        where: { id },
        data: {
          status: LoanStatus.RETURNED,
          returnDate,
          totalFine: fineDetails.totalFine,
        },
        include: LOAN_INCLUDE,
      });

      return {
        ...updatedLoan,
        fineDetails,
      };
    });
  }
}
