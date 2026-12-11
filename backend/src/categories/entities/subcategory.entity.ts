import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Category } from './category.entity';
import { Expense } from '../../expenses/entities/expense.entity';
import { User } from '../../auth/entities/user.entity';

@Entity('subcategories')
@Unique('uq_subcategory_category_user_name', ['categoryId', 'userId', 'name'])
export class Subcategory {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Index('idx_subcategories_category')
  @Column()
  categoryId: number;

  @ManyToOne(() => Category, (category) => category.subcategories, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'categoryId' })
  category: Category;

  @Index('idx_subcategories_user')
  @Column({ type: 'int', nullable: true })
  userId: number | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: User | null;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => Expense, (expense) => expense.subcategory)
  expenses: Expense[];
}
