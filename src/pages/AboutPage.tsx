import alipayImg from '../assets/donate/alipay-qr.jpg';
import wechatImg from '../assets/donate/wechat-qr.jpg';

const GITHUB_URL = 'https://github.com/isdragondown/Dragon-frp';

export default function AboutPage() {
  const handleOpenGithub = () => {
    window.electronAPI.openExternal(GITHUB_URL);
  };

  return (
    <section className="section about-page">
      <div className="section-header">
        <h2>关于</h2>
      </div>
      <div className="section-body about-body">
        <div className="about-content">
          <div className="about-hero">
            <span className="about-dragon">🐉</span>
            <h3>龙龙frp</h3>
            <p className="about-version">v1.0.0</p>
            <p className="about-desc">跨平台 FRP 管理工具</p>
          </div>

          <div className="about-links">
            <button className="btn btn-primary about-link-btn" onClick={handleOpenGithub}>
              GitHub 仓库
            </button>
            <p className="about-url">{GITHUB_URL}</p>
          </div>

          <div className="about-donate">
            <h4 className="about-donate-title">赞赏支持</h4>
            <p className="about-donate-desc">如果这个工具对你有帮助，欢迎扫码赞赏 ☕</p>
            <div className="about-donate-grid">
              <div className="donate-card donate-alipay">
                <img src={alipayImg} alt="支付宝赞赏码" className="donate-qrcode" />
                <span className="donate-label">支付宝</span>
              </div>
              <div className="donate-card donate-wechat">
                <img src={wechatImg} alt="微信赞赏码" className="donate-qrcode" />
                <span className="donate-label">微信</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
