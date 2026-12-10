import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from './categories/categories.module';
import { ExpensesModule } from './expenses/expenses.module';
import { AuthModule } from './auth/auth.module';
import { Category } from './categories/entities/category.entity';
import { Subcategory } from './categories/entities/subcategory.entity';
import { Expense } from './expenses/entities/expense.entity';
import { User } from './auth/entities/user.entity';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok', database: 'mysql' };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '.env.local'],
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql' as const,
        host: config.get<string>('DB_HOST', '127.0.0.1'),
        port: Number(config.get<string>('DB_PORT', '3306')),
        username: config.get<string>('DB_USER', 'root'),
        password: config.get<string>('DB_PASSWORD', 'root'),
        database: config.get<string>('DB_NAME', 'expense_tracker'),
        entities: [User, Category, Subcategory, Expense],
        synchronize: config.get<string>('DB_SYNC', 'true') === 'true',
        dateStrings: ['DATE'],
        connectorPackage: 'mysql2' as const,
        extra: {
          allowPublicKeyRetrieval:
            config.get<string>('DB_ALLOW_PUBLIC_KEY_RETRIEVAL', 'true') ===
            'true',
        },
      }),
    }),
    AuthModule,
    CategoriesModule,
    ExpensesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
