import BackgroundLayer from '../common/backgroundLayer';
import SnowflakesBackground from '../SnowFlake/StarryBackground';

const meta = {
  backgroundColor: '#32bcbd',
  bg: '/images/bg/about-background.svg',
  title: 'About',
};

const AboutSection = () => {
  return (
    <div className='panel w-screen h-full flex-shrink-0 relative'>
      <BackgroundLayer
        // imgBg={meta.bg}
        // alt={meta.title}
        bgColor={meta.backgroundColor}
      />
      <SnowflakesBackground />
    </div>
  );
};

export default AboutSection;
