import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CreateLoanDto } from './dto/create-loan.dto.js';
import { QueryLoanDto } from './dto/query-loan.dto.js';
import { ReturnLoanDto } from './dto/return-loan.dto.js';
import { LoansService } from './loans.service.js';

@Controller('loans')
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createLoanDto: CreateLoanDto) {
    const data = await this.loansService.create(createLoanDto);
    return {
      message: 'Transaksi peminjaman berhasil dibuat',
      data,
    };
  }

  @Get()
  async findAll(@Query() query: QueryLoanDto) {
    const data = await this.loansService.findAll(query);
    return {
      message: 'Daftar transaksi peminjaman berhasil diambil',
      data,
    };
  }

  // Penting: dideklarasikan sebelum @Get(':id') agar segmen 'member' tidak dianggap sebagai :id
  @Get('member/:memberId')
  async findByMember(@Param('memberId', ParseIntPipe) memberId: number) {
    const data = await this.loansService.findByMember(memberId);
    return {
      message: 'Daftar peminjaman anggota berhasil diambil',
      data,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const data = await this.loansService.findOne(id);
    return {
      message: 'Detail transaksi peminjaman berhasil diambil',
      data,
    };
  }

  @Post(':id/return')
  @HttpCode(HttpStatus.OK)
  async returnLoan(
    @Param('id', ParseIntPipe) id: number,
    @Body() returnLoanDto?: ReturnLoanDto,
  ) {
    const data = await this.loansService.returnLoan(id, returnLoanDto);
    return {
      message: 'Pengembalian buku berhasil diproses',
      data,
    };
  }
}
