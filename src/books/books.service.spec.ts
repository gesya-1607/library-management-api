import { ConflictException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { BooksService } from './books.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('BooksService', () => {
  let service: BooksService;
  let prisma: {
    book: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    loanItem: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      book: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      loanItem: {
        findFirst: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    service = new BooksService(prisma as unknown as PrismaService);
  });

  it('menolak pembuatan buku jika ISBN sudah terdaftar (409)', async () => {
    prisma.book.findUnique.mockResolvedValue({ id: 1, isbn: '978-602-001' });

    await expect(
      service.create({
        title: 'Clean Code',
        author: 'Robert C. Martin',
        isbn: '978-602-001',
        publisher: 'Prentice Hall',
        stock: 5,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('menolak penghapusan buku yang masih memiliki peminjaman aktif (409)', async () => {
    prisma.book.findUnique.mockResolvedValue({ id: 1, title: 'Clean Code' });
    prisma.loanItem.findFirst.mockResolvedValue({ id: 10, loanId: 2 });

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
    expect(prisma.book.delete).not.toHaveBeenCalled();
  });

  it('menghapus buku jika tidak memiliki peminjaman aktif', async () => {
    const book = { id: 1, title: 'Clean Code' };
    prisma.book.findUnique.mockResolvedValue(book);
    prisma.loanItem.findFirst.mockResolvedValue(null);
    prisma.book.delete.mockResolvedValue(book);

    const result = await service.remove(1);
    expect(result).toEqual(book);
    expect(prisma.book.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it('melempar 404 jika buku tidak ditemukan', async () => {
    prisma.book.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
