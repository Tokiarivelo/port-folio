import MenuBar from '../menubar/MenuBar';
import HorizontalScroll from './horizontalScroll';

const sections = [
  {
    id: 'home',
    color: '#a77ed0',
    bg: '/images/bg/home-background.svg',
    title: 'Home',
  },
  {
    id: 'about',
    color: '#32bcbd',
    bg: '/images/bg/about-background.svg',
    title: 'About',
  },
  {
    id: 'work',
    color: '#d3928a',
    bg: '/images/bg/work-background.svg',
    title: 'Work',
  },
  {
    id: 'contact',
    color: '#795ae4',
    bg: '/images/bg/contact-background.svg',
    title: 'Contact',
  },
];

const menues = [
  {
    title: 'Home',
    path: '/home',
    color: '#ffffff',
    backgoundColor: '#b394d1',
    mainColor: '#a77ed0',
  },
  {
    title: 'About',
    path: '/about',
    color: '#ffffff',
    backgoundColor: '#84dbdb',
    mainColor: '#32bcbd',
  },
  {
    title: 'Work',
    path: '/work',
    color: '#ffffff',
    backgoundColor: '#efa9a0',
    mainColor: '#d3928a',
  },
  {
    title: 'Contact',
    path: '/contact',
    color: '#ffffff',
    backgoundColor: '#ad99f2',
    mainColor: '#795ae4',
  },
];

export function Main() {
  return (
    <main className='relative w-full h-full'>
      <HorizontalScroll sections={sections} />
    </main>
  );
}
