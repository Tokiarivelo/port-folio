import BackgroundLayer from '../common/backgroundLayer';
import NeuralNetworkBackground from '../neuralNetwork/NeuralNetworkBackground';
// import dynamic from 'next/dynamic';

// const NeuralNetworkBackground = dynamic(
//   () => import('../neuralNetwork/NeuralNetworkBackground'),
//   {
//     ssr: false,
//   }
// );

const meta = {
  backgroundColor: '#d3928a',
  bg: '/images/bg/work-background.svg',
  title: 'Work',
};

const WorkSection = () => {
  return (
    <div className='panel w-screen h-full flex-shrink-0 relative'>
      <BackgroundLayer
        // imgBg={meta.bg}
        // alt={meta.title}
        bgColor={meta.backgroundColor}
      />
      <NeuralNetworkBackground />
    </div>
  );
};

export default WorkSection;
