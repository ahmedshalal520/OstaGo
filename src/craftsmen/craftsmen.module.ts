import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Craftsman } from './entities/craftsman.entity';
import { CraftsmenService } from './craftsmen.service';
import { CraftsmenController } from './craftsmen.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Craftsman])],
  providers: [CraftsmenService],
  controllers: [CraftsmenController],
  exports: [CraftsmenService],
})
export class CraftsmenModule {}