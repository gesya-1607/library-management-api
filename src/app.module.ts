import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { BooksModule } from './books/books.module.js';
import { LoansModule } from './loans/loans.module.js';
import { MembersModule } from './members/members.module.js';
import { PrismaModule } from './prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, BooksModule, MembersModule, LoansModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
