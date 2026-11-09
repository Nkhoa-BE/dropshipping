import { Link } from 'react-router-dom';
import { homeFor, useAuth } from '../auth/AuthContext';

export default function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="center-page">
      <div className="card narrow text-center">
        <p className="big-code">404</p>
        <h1>Không tìm thấy trang</h1>
        <p className="muted">Đường dẫn không tồn tại hoặc đã bị thay đổi.</p>
        <Link className="btn btn-primary" to={user ? homeFor(user.role) : '/login'}>Về trang chính</Link>
      </div>
    </div>
  );
}
