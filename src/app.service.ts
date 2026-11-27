import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHealth() {
    return {
      service: 'Library Management API',
      status: 'UP',
    };
  }
}
