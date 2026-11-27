import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LoanStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateBookDto } from './dto/create-book.dto.js';
import type { QueryBookDto } from './dto/query-book.dto.js';
import type { UpdateBookDto } from './dto/update-book.dto.js';

@Injectable()
export class BooksService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateBookDto) {
    const existing = await this.prisma.book.findUnique({
      where: { isbn: dto.isbn },
    });

    if (existing) {
      throw new ConflictException(
        `Buku dengan ISBN "${dto.isbn}" sudah terdaftar`,
      );
    }

    return this.prisma.book.create({
      data: dto,
    });
  }

  async findAll(query: QueryBookDto) {
    const where: Prisma.BookWhereInput = {};
    const conditions: Prisma.BookWhereInput[] = [];

    if (query.search) {
      conditions.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { author: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    if (query.title) {
      conditions.push({
        title: { contains: query.title, mode: 'insensitive' },
      });
    }

    if (query.author) {
      conditions.push({
        author: { contains: query.author, mode: 'insensitive' },
      });
    }

    if (query.inStock === 'true') {
      conditions.push({ stock: { gt: 0 } });
    } else if (query.inStock === 'false') {
      conditions.push({ stock: { equals: 0 } });
    }

    if (conditions.length > 0) {
      where.AND = conditions;
    }

    return this.prisma.book.findMany({
      where,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { id },
    });

    if (!book) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan`);
    }

    return book;
  }

  async update(id: number, dto: UpdateBookDto) {
    const existing = await this.prisma.book.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan`);
    }

    if (dto.isbn && dto.isbn !== existing.isbn) {
      const duplicateIsbn = await this.prisma.book.findUnique({
        where: { isbn: dto.isbn },
      });

      if (duplicateIsbn) {
        throw new ConflictException(
          `Buku dengan ISBN "${dto.isbn}" sudah terdaftar`,
        );
      }
    }

    return this.prisma.book.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.book.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException(`Buku dengan ID ${id} tidak ditemukan`);
      }

      const activeLoanItem = await tx.loanItem.findFirst({
        where: {
          bookId: id,
          loan: {
            status: LoanStatus.BORROWED,
          },
        },
        select: { id: true, loanId: true },
      });

      if (activeLoanItem) {
        throw new ConflictException(
          `Buku dengan ID ${id} tidak dapat dihapus karena masih memiliki peminjaman aktif`,
        );
      }

      return tx.book.delete({
        where: { id },
      });
    });
  }
}
