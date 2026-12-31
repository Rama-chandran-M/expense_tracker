import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { IncomeSourcesService } from './income-sources.service';
import { CreateIncomeSourceDto } from './dto/create-income-source.dto';
import { JwtAuthGuard, type AuthenticatedUser } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';

@Controller('income-sources')
@UseGuards(JwtAuthGuard)
export class IncomeSourcesController {
  constructor(private readonly sourcesService: IncomeSourcesService) {}

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.sourcesService.findAll(user.userId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateIncomeSourceDto,
  ) {
    return this.sourcesService.create(user.userId, dto);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return this.sourcesService.remove(user.userId, id);
  }
}
