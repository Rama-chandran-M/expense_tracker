import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Category } from '../../categories/entities/category.entity';
import { Subcategory } from '../../categories/entities/subcategory.entity';
import { User } from '../../auth/entities/user.entity';

const decimalTransformer = {
  to: (value: number): number => value,
  from: (value: string | number): number =>
    typeof value === 'string' ? parseFloat(value) : Number(value),
};

@Entity('expenses')
export class Expense {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: decimalTransformer,
  })
  amount: number;

  @Index('idx_expenses_date')
  @Column({ type: 'date' })
  expenseDate: string;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Index('idx_expenses_category')
  @Column()
  categoryId: number;

  @ManyToOne(() => Category, (category) => category.expenses, {
    eager: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'categoryId' })
  category: Category;

  @Index('idx_expenses_subcategory')
  @Column({ type: 'int', nullable: true })
  subcategoryId: number | null;

  @ManyToOne(() => Subcategory, (subcategory) => subcategory.expenses, {
    eager: true,
    nullable: true,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'subcategoryId' })
  subcategory: Subcategory | null;

  @Index('idx_expenses_user')
  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, (user) => user.expenses, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
