import { Bubbles } from './Bubbles';

const BubblesBackground = () => {
  return (
    <div className='fixed inset-0 z-10 pointer-events-none'>
      <Bubbles />
    </div>
  );
};

export default BubblesBackground;
