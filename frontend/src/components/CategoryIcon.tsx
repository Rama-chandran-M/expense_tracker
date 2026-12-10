import {
  Bike,
  Briefcase,
  Car,
  Film,
  Gift,
  HeartPulse,
  Home,
  Plane,
  ShoppingCart,
  Tag,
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
    default:
      return <Tag size={size} />;
  }
}
