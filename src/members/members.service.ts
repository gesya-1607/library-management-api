import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LoanStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateMemberDto } from './dto/create-member.dto.js';
import type { QueryMemberDto } from './dto/query-member.dto.js';
import type { UpdateMemberDto } from './dto/update-member.dto.js';

@Injectable()
export class MembersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateMemberDto) {
    const existing = await this.prisma.member.findUnique({
      where: { email: dto.email },
    });

    if (existing) {
      throw new ConflictException(
        `Anggota dengan email "${dto.email}" sudah terdaftar`,
      );
    }

    return this.prisma.member.create({
      data: dto,
    });
  }

  async findAll(query: QueryMemberDto) {
    const keyword = query.name || query.search;
    const where: Prisma.MemberWhereInput = keyword
      ? {
          name: {
            contains: keyword,
            mode: 'insensitive',
          },
        }
      : {};

    return this.prisma.member.findMany({
      where,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const member = await this.prisma.member.findUnique({
      where: { id },
    });

    if (!member) {
      throw new NotFoundException(`Anggota dengan ID ${id} tidak ditemukan`);
    }

    return member;
  }

  async update(id: number, dto: UpdateMemberDto) {
    const existing = await this.prisma.member.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Anggota dengan ID ${id} tidak ditemukan`);
    }

    if (dto.email && dto.email !== existing.email) {
      const duplicateEmail = await this.prisma.member.findUnique({
        where: { email: dto.email },
      });

      if (duplicateEmail) {
        throw new ConflictException(
          `Anggota dengan email "${dto.email}" sudah terdaftar`,
        );
      }
    }

    return this.prisma.member.update({
      where: { id },
      data: dto,
    });
  }

  async remove(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.member.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException(`Anggota dengan ID ${id} tidak ditemukan`);
      }

      const activeLoan = await tx.loan.findFirst({
        where: {
          memberId: id,
          status: LoanStatus.BORROWED,
        },
        select: { id: true },
      });

      if (activeLoan) {
        throw new ConflictException(
          `Anggota dengan ID ${id} tidak dapat dihapus karena masih memiliki peminjaman aktif`,
        );
      }

      return tx.member.delete({
        where: { id },
      });
    });
  }
}
