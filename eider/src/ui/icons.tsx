import {
  Apple, Bed, Bike, BookOpen, Brush, Coffee, Droplet, Dumbbell, Flower2, Footprints, GraduationCap, HandHeart, Heart, House, Languages,
  Leaf, MoonStar, Music, NotebookPen, PersonStanding, Phone, Pill, Salad, Smartphone, Sparkles, Sun, Timer, Users, Utensils, Waves, Wind, type LucideIcon,
} from 'lucide-preact';

export const ICONS: Record<string, [LucideIcon, string]> = {
  stretch: [PersonStanding, 'Stretch'], walk: [Footprints, 'Walk'], weights: [Dumbbell, 'Weights'], bike: [Bike, 'Bike'], swim: [Waves, 'Swim'],
  water: [Droplet, 'Water'], apple: [Apple, 'Fruit'], salad: [Salad, 'Salad'], meal: [Utensils, 'Meal'], coffee: [Coffee, 'Coffee'], pill: [Pill, 'Medicine'],
  book: [BookOpen, 'Read'], write: [NotebookPen, 'Write'], study: [GraduationCap, 'Study'], language: [Languages, 'Language'], music: [Music, 'Music'], art: [Brush, 'Art'],
  breathe: [Wind, 'Breathe'], calm: [Flower2, 'Calm'], gratitude: [HandHeart, 'Gratitude'], sun: [Sun, 'Sunlight'], moon: [MoonStar, 'Evening'], bed: [Bed, 'Bed'],
  phoneoff: [Smartphone, 'Phone'], call: [Phone, 'Call'], people: [Users, 'People'], heart: [Heart, 'Heart'], home: [House, 'Home'], clean: [Sparkles, 'Tidy'], plant: [Leaf, 'Plants'], timer: [Timer, 'Timer'],
};
export function HabitIcon({ name, size = 20 }: { name: string; size?: number }) {
  const I = (ICONS[name] ?? ICONS.plant!)[0];
  return <I size={size} strokeWidth={1.9} aria-hidden="true" />;
}
