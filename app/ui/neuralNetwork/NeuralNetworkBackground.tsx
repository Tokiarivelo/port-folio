import { NeuralNetwork } from './NeuralNetwork';

const NeuralNetworkBackground = () => {
  return (
    <div className='fixed inset-0 z-10 pointer-events-none'>
      <NeuralNetwork />
    </div>
  );
};

export default NeuralNetworkBackground;
