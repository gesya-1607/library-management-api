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
import { BooksService } from './books.service.js';
import { CreateBookDto } from './dto/create-book.dto.js';
import { QueryBookDto } from './dto/query-book.dto.js';
import { UpdateBookDto } from './dto/update-book.dto.js';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createBookDto: CreateBookDto) {
    const data = await this.booksService.create(createBookDto);
    return {
      message: 'Buku berhasil ditambahkan',
      data,
    };
  }

  @Get()
  async findAll(@Query() query: QueryBookDto) {
    const data = await this.booksService.findAll(query);
    return {
      message: 'Daftar buku berhasil diambil',
      data,
    };
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const data = await this.booksService.findOne(id);
    return {
      message: 'Detail buku berhasil diambil',
      data,
    };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateBookDto: UpdateBookDto,
  ) {
    const data = await this.booksService.update(id, updateBookDto);
    return {
      message: 'Data buku berhasil diperbarui',
      data,
    };
  }

  @Delete(':id')
  async remove(@Param('id', ParseIntPipe) id: number) {
    const data = await this.booksService.remove(id);
    return {
      message: 'Buku berhasil dihapus',
      data,
    };
  }
}
