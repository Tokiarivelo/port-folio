import { Snowflakes } from './Snowflakes';

const SnowflakesBackground = () => {
  return (
    <div className='fixed inset-0 z-10 pointer-events-none'>
      <Snowflakes />
    </div>
  );
};

export default SnowflakesBackground;
