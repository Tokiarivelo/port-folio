import BubblesBackground from '../bubbles/BubblesBackground';
import BackgroundLayer from '../common/backgroundLayer';

const meta = {
  backgroundColor: '#795ae4',
  bg: '/images/bg/contact-background.svg',
  title: 'Contact',
};

const ContactSection = () => {
  return (
    <div className='panel w-screen h-full flex-shrink-0 relative'>
      <BackgroundLayer
        // imgBg={meta.bg}
        // alt={meta.title}
        bgColor={meta.backgroundColor}
      />
      <BubblesBackground />
    </div>
  );
};

export default ContactSection;
