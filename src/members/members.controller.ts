import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateMemberDto } from './dto/create-member.dto.js';
import { QueryMemberDto } from './dto/query-member.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import { MembersService } from './members.service.js';

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createMemberDto: CreateMemberDto) {
    const data = await this.membersService.create(createMemberDto);
    return {
      message: 'Anggota berhasil didaftarkan',
      data,
    };
  }

  @Get()
  async findAll(@Query() query: QueryMemberDto) {
    const data = await this.membersService.findAll(query);
    return {
      message: 'Daftar anggota berhasil diambil',
      data,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const data = await this.membersService.findOne(id);
    return {
      message: 'Detail anggota berhasil diambil',
      data,
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateMemberDto: UpdateMemberDto,
  ) {
    const data = await this.membersService.update(id, updateMemberDto);
    return {
      message: 'Data anggota berhasil diperbarui',
      data,
    };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    const data = await this.membersService.remove(id);
    return {
      message: 'Anggota berhasil dihapus',
      data,
    };
  }
}
