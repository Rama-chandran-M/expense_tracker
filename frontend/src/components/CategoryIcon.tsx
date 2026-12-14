import {
  Bike,
  Briefcase,
  Building2,
  Car,
  Coins,
  Film,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  RotateCcw,
  ShoppingCart,
  Tag,
  TrendingUp,
  Utensils,
  Zap,
} from 'lucide-react';

export const CATEGORY_ICONS = [
  { key: 'bike', label: 'Bike' },
  { key: 'utensils', label: 'Dining' },
  { key: 'shopping-cart', label: 'Shopping' },
  { key: 'car', label: 'Transport' },
  { key: 'zap', label: 'Utilities' },
  { key: 'film', label: 'Entertainment' },
  { key: 'heart-pulse', label: 'Health' },
  { key: 'home', label: 'Home' },
  { key: 'briefcase', label: 'Work' },
  { key: 'plane', label: 'Travel' },
  { key: 'gift', label: 'Gifts' },
  { key: 'tag', label: 'General' },
] as const;

export const INCOME_ICONS = [
  { key: 'briefcase', label: 'Salary' },
  { key: 'laptop', label: 'Freelance' },
  { key: 'building', label: 'Business' },
  { key: 'trending-up', label: 'Investments' },
  { key: 'home', label: 'Rental' },
  { key: 'gift', label: 'Bonus' },
  { key: 'rotate-ccw', label: 'Refunds' },
  { key: 'coins', label: 'Other' },
] as const;

export const CATEGORY_COLORS = [
  '#f97316',
  '#22c55e',
  '#3b82f6',
  '#eab308',
  '#a855f7',
  '#ef4444',
  '#6366f1',
  '#14b8a6',
  '#ec4899',
  '#64748b',
];

export const INCOME_COLORS = [
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#64748b',
];

export function CategoryIcon({
  icon,
  size = 15,
}: {
  icon?: string;
  size?: number;
}) {
  switch (icon) {
    case 'bike':
      return <Bike size={size} />;
    case 'utensils':
      return <Utensils size={size} />;
    case 'shopping-cart':
      return <ShoppingCart size={size} />;
    case 'car':
      return <Car size={size} />;
    case 'zap':
      return <Zap size={size} />;
    case 'film':
      return <Film size={size} />;
    case 'heart-pulse':
      return <HeartPulse size={size} />;
    case 'home':
      return <Home size={size} />;
    case 'briefcase':
      return <Briefcase size={size} />;
    case 'plane':
      return <Plane size={size} />;
    case 'gift':
      return <Gift size={size} />;
    case 'laptop':
      return <Laptop size={size} />;
    case 'building':
      return <Building2 size={size} />;
    case 'trending-up':
      return <TrendingUp size={size} />;
    case 'rotate-ccw':
      return <RotateCcw size={size} />;
    case 'coins':
      return <Coins size={size} />;
    default:
      return <Tag size={size} />;
  }
}
