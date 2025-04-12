import ScrollWrapper from '../ui/common/ScrollWrapper';
import MenuBar from '../ui/menubar/MenuBar';

const MainLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className='relative w-full h-full'>
      <div className='h-screen w-screen'>
        <MenuBar />
        <ScrollWrapper>{children}</ScrollWrapper>
      </div>
    </div>
  );
};

export default MainLayout;
