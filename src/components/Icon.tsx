import {
  Activity, Apple, Book, Brain, Briefcase, Camera, Car, Code, Coffee, Dumbbell, Droplet, Flame, Folder, Footprints,
  Gamepad2, Globe, GraduationCap, Heart, Home, Leaf, LucideProps, Megaphone, Moon, Music, Palette, PenTool, Pill,
  Plane, Rocket, ShoppingCart, Sparkles, Star, Sun, Target, Trophy, Users, Utensils, Wallet, Zap, Bike, Baby, Dog,
  Bed, Laptop, Mountain, Smile, Tag, Calendar,
} from './icons';
import type { ComponentType } from 'react';

export const ICONS: Record<string, ComponentType<LucideProps>> = {
  tag: Tag, calendar: Calendar, target: Target, rocket: Rocket, flame: Flame, trophy: Trophy, star: Star, sparkles: Sparkles, zap: Zap,
  folder: Folder, briefcase: Briefcase, globe: Globe, megaphone: Megaphone, code: Code, laptop: Laptop, palette: Palette,
  pen: PenTool, users: Users, wallet: Wallet, home: Home, plane: Plane, car: Car, camera: Camera, music: Music,
  book: Book, brain: Brain, graduation: GraduationCap, dumbbell: Dumbbell, bike: Bike, footprints: Footprints,
  activity: Activity, heart: Heart, utensils: Utensils, apple: Apple, coffee: Coffee, droplet: Droplet, pill: Pill,
  leaf: Leaf, moon: Moon, sun: Sun, bed: Bed, smile: Smile, mountain: Mountain, shopping: ShoppingCart,
  gamepad: Gamepad2, baby: Baby, dog: Dog,
};

export function Icon({ name, ...p }: { name: string } & LucideProps) {
  const C = ICONS[name] || Sparkles;
  return <C strokeWidth={1.9} {...p} />;
}
