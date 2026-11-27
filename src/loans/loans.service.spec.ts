import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { LoanStatus } from '@prisma/client';
import { vi } from 'vitest';
import {
  FINE_PER_BOOK_PER_DAY,
  LOAN_DURATION_DAYS,
  LoansService,
} from './loans.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('LoansService', () => {
  let service: LoansService;
  let prisma: {
    member: {
      findUnique: ReturnType<typeof vi.fn>;
    };
    book: {
      updateMany: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    loan: {
      create: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    $queryRaw: ReturnType<typeof vi.fn>;
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      member: {
        findUnique: vi.fn(),
      },
      book: {
        updateMany: vi.fn(),
        update: vi.fn(),
      },
      loan: {
        create: vi.fn(),
        findMany: vi.fn(),
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      $queryRaw: vi.fn(),
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    service = new LoansService(prisma as unknown as PrismaService);
  });

  describe('calculateFine', () => {
    it('menghasilkan denda Rp0 jika dikembalikan tepat waktu atau lebih awal', () => {
      const dueDate = new Date('2026-11-10T10:00:00.000Z');
      const returnDate = new Date('2026-11-10T10:00:00.000Z');

      const result = service.calculateFine(dueDate, returnDate, 3);
      expect(result).toEqual({
        lateDays: 0,
        totalBooks: 3,
        finePerBookPerDay: FINE_PER_BOOK_PER_DAY,
        totalFine: 0,
      });
    });

    it('menghitung denda Rp2.000 per buku per hari keterlambatan', () => {
      const dueDate = new Date('2026-11-10T10:00:00.000Z');
      const returnDate = new Date('2026-11-13T10:00:00.000Z'); // 3 hari terlambat

      const result = service.calculateFine(dueDate, returnDate, 3);
      expect(result).toEqual({
        lateDays: 3,
        totalBooks: 3,
        finePerBookPerDay: 2000,
        totalFine: 18000,
      });
    });
  });

  describe('create', () => {
    it('menolak peminjaman jika jumlah buku <= 0 (400)', async () => {
      await expect(
        service.create({
          memberId: 1,
          items: [{ bookId: 1, quantity: 0 }],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('menolak peminjaman jika anggota belum terdaftar (404)', async () => {
      prisma.member.findUnique.mockResolvedValue(null);

      await expect(
        service.create({
          memberId: 99,
          items: [{ bookId: 1, quantity: 1 }],
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('menolak peminjaman jika stok buku kosong (409)', async () => {
      prisma.member.findUnique.mockResolvedValue({ id: 1, name: 'Budi' });
      prisma.$queryRaw.mockResolvedValue([
        { id: 1, title: 'Clean Code', stock: 0 },
      ]);

      await expect(
        service.create({
          memberId: 1,
          items: [{ bookId: 1, quantity: 1 }],
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('membuat peminjaman multi-buku, mengurangi stok, dan menetapkan dueDate 7 hari', async () => {
      const loanDateStr = '2026-11-01T00:00:00.000Z';
      prisma.member.findUnique.mockResolvedValue({ id: 1, name: 'Budi' });
      prisma.$queryRaw.mockResolvedValue([
        { id: 1, title: 'Clean Code', stock: 5 },
        { id: 2, title: 'Refactoring', stock: 3 },
      ]);
      prisma.book.updateMany.mockResolvedValue({ count: 1 });
      prisma.loan.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 10,
          ...data,
        }),
      );

      const result = await service.create({
        memberId: 1,
        loanDate: loanDateStr,
        items: [
          { bookId: 2, quantity: 1 },
          { bookId: 1, quantity: 2 },
        ],
      });

      expect(prisma.book.updateMany).toHaveBeenCalledTimes(2);
      expect(prisma.book.updateMany).toHaveBeenNthCalledWith(1, {
        where: { id: 1, stock: { gte: 2 } },
        data: { stock: { decrement: 2 } },
      });
      expect(prisma.book.updateMany).toHaveBeenNthCalledWith(2, {
        where: { id: 2, stock: { gte: 1 } },
        data: { stock: { decrement: 1 } },
      });

      const createdLoan = result as unknown as {
        loanDate: Date;
        dueDate: Date;
      };
      const diffDays =
        (createdLoan.dueDate.getTime() - createdLoan.loanDate.getTime()) /
        (24 * 60 * 60 * 1000);
      expect(diffDays).toBe(LOAN_DURATION_DAYS);
    });

    it('mencegah stok negatif saat update atomik gagal karena transaksi bersamaan (409)', async () => {
      prisma.member.findUnique.mockResolvedValue({ id: 1, name: 'Budi' });
      prisma.$queryRaw.mockResolvedValue([
        { id: 1, title: 'Clean Code', stock: 1 },
      ]);
      prisma.book.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.create({
          memberId: 1,
          items: [{ bookId: 1, quantity: 1 }],
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('returnLoan', () => {
    it('menolak pengembalian jika transaksi sudah berstatus RETURNED (409)', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 1 }]);
      prisma.loan.findUnique.mockResolvedValue({
        id: 1,
        status: LoanStatus.RETURNED,
        loanDate: new Date('2026-11-01T00:00:00.000Z'),
        dueDate: new Date('2026-11-08T00:00:00.000Z'),
        items: [{ bookId: 1, quantity: 2 }],
      });

      await expect(service.returnLoan(1)).rejects.toThrow(ConflictException);
      expect(prisma.book.update).not.toHaveBeenCalled();
    });

    it('mengembalikan stok buku, mengubah status ke RETURNED, dan menghitung denda keterlambatan', async () => {
      prisma.$queryRaw.mockResolvedValue([{ id: 1 }]);
      prisma.loan.findUnique.mockResolvedValue({
        id: 1,
        status: LoanStatus.BORROWED,
        loanDate: new Date('2026-11-01T00:00:00.000Z'),
        dueDate: new Date('2026-11-08T00:00:00.000Z'),
        items: [
          { bookId: 1, quantity: 2 },
          { bookId: 2, quantity: 1 },
        ],
      });
      prisma.book.update.mockResolvedValue({});
      prisma.loan.update.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 1,
          ...data,
        }),
      );

      const result = await service.returnLoan(1, {
        returnDate: '2026-11-10T00:00:00.000Z', // 2 hari terlambat x 3 buku x Rp2.000 = Rp12.000
      });

      expect(prisma.book.update).toHaveBeenCalledTimes(2);
      expect(prisma.book.update).toHaveBeenNthCalledWith(1, {
        where: { id: 1 },
        data: { stock: { increment: 2 } },
      });
      expect(prisma.book.update).toHaveBeenNthCalledWith(2, {
        where: { id: 2 },
        data: { stock: { increment: 1 } },
      });
      expect(result.status).toBe(LoanStatus.RETURNED);
      expect(result.totalFine).toBe(12000);
      expect(result.fineDetails).toEqual({
        lateDays: 2,
        totalBooks: 3,
        finePerBookPerDay: 2000,
        totalFine: 12000,
      });
    });
  });
});
