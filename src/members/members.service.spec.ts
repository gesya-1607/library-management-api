import { ConflictException, NotFoundException } from '@nestjs/common';
import { vi } from 'vitest';
import { MembersService } from './members.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('MembersService', () => {
  let service: MembersService;
  let prisma: {
    member: {
      findUnique: ReturnType<typeof vi.fn>;
      findMany: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      delete: ReturnType<typeof vi.fn>;
    };
    loan: {
      findFirst: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    prisma = {
      member: {
        findUnique: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      loan: {
        findFirst: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prisma),
      ),
    };

    service = new MembersService(prisma as unknown as PrismaService);
  });

  it('menolak pendaftaran anggota dengan email duplikat (409)', async () => {
    prisma.member.findUnique.mockResolvedValue({
      id: 1,
      email: 'budi@example.com',
    });

    await expect(
      service.create({
        name: 'Budi',
        email: 'budi@example.com',
        phone: '08123456789',
        address: 'Jakarta',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('menolak penghapusan anggota yang masih memiliki peminjaman aktif (409)', async () => {
    prisma.member.findUnique.mockResolvedValue({ id: 1, name: 'Budi' });
    prisma.loan.findFirst.mockResolvedValue({ id: 10 });

    await expect(service.remove(1)).rejects.toThrow(ConflictException);
    expect(prisma.member.delete).not.toHaveBeenCalled();
  });

  it('melempar 404 jika anggota tidak ditemukan', async () => {
    prisma.member.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });
});
