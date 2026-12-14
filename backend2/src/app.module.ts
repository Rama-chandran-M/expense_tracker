import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { ExpensesModule } from './expenses/expenses.module';
import { IncomesModule } from './incomes/incomes.module';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok', database: 'mongodb' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>(
          'MONGODB_URI',
          'mongodb://127.0.0.1:27017/expense_tracker',
        ),
        dbName: config.get<string>('MONGODB_DB_NAME', 'expense_tracker'),
        family: 4,
        serverSelectionTimeoutMS: 10000,
      }),
    }),
    AuthModule,
    CategoriesModule,
    ExpensesModule,
    IncomesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
