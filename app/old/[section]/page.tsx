import { sections } from '@/app/lib/constants/main';
import HorizontalScroll from '@/app/ui/common/horizontalScroll';

export default function MainPage() {
  return <HorizontalScroll sections={sections} />;
}
