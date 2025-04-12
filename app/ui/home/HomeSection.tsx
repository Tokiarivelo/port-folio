import BackgroundLayer from '../common/backgroundLayer';
import StarryBackground from '../Stars/StarryBackground';

const meta = {
  backgroundColor: '#a77ed0',
  bg: '/images/bg/home-background.svg',
  title: 'Home',
};

const HomeSection = () => {
  return (
    <div className='panel w-screen h-full flex-shrink-0 relative'>
      <BackgroundLayer
        // imgBg={meta.bg}
        // alt={meta.title}
        bgColor={meta.backgroundColor}
      />
      <StarryBackground />
    </div>
  );
};

export default HomeSection;
