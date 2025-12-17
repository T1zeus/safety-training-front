import { Layout, Menu, Card } from 'antd';
import { Link } from 'react-router-dom';

import './index.less';
import LogoImg from '/vite.svg';
import AvatarImg from '/avatar.png';

const { Content, Footer } = Layout;
const { Meta } = Card;

const items = Array.from({ length: 3 }).map((_, index) => ({
  key: String(index + 1),
  label: `nav ${index + 1}`,
}));

function Home() {
  return (
    <div className='home'>
      <Layout>
        <header className='header'>
          <div className='logo'>
            <img src={LogoImg} />
            <span className='logo-txt'>安全培训平台</span>
          </div>
          <div className='user'>
            <img className='user-img' src={AvatarImg} />
            <span className='user-txt'>赵子龙</span>
          </div>
        </header>
        <Content className='content'>
          <Card title="安全意识培训" extra={<Link to={"/"}>全部 &gt;</Link>} className='vedio-card'>
            <div className='vedio-list'>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="01课 个人信息保护合规审计"
                  description="观看进度：52%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="02课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
            </div>
          </Card>

          <Card title="WEB知识扫盲" extra={<Link to={"/"}>全部 &gt;</Link>} className='vedio-card'>
            <div className='vedio-list'>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="01课 个人信息保护合规审计"
                  description="观看进度：52%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="02课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="03课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="04课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="05课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
            </div>
          </Card>

          <Card title="信息安全技术沙龙" extra={<Link to={"/"}>全部 &gt;</Link>} className='vedio-card'>
            <div className='vedio-list'>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="01课 个人信息保护合规审计"
                  description="观看进度：52%"
                />
              </Card>
              <Card
                className='vedio-item'
                cover={
                  <img
                    draggable={false}
                    alt="example"
                    src="https://gw.alipayobjects.com/zos/rmsportal/JiqGstEfoWAOHiTxclqi.png"
                  />
                }
              >
                <Meta
                  title="02课 个人信息保护合规审计"
                  description="观看进度：0%"
                />
              </Card>
            </div>
          </Card>
        </Content>
        <Footer style={{ textAlign: 'center' }}>
          © {new Date().getFullYear()} BUGBANK（www.bugbank.cn）版权所有
        </Footer>
      </Layout>
    </div>
  )
}

export default Home