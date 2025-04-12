import { Star } from './Star';

const StarryBackground = () => {
  return (
    <div className='fixed inset-0 z-10 pointer-events-none'>
      <Star />
    </div>
  );
};

export default StarryBackground;
