import { Link } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <TreeArt species="oak" stage="sapling" className="h-24 w-24" />
      <h1 className="mt-4 text-2xl font-bold text-ink">
        This path hasn't grown anything yet
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted">
        The page you're looking for doesn't exist — but your forest is still
        waiting for you.
      </p>
      <Link to="/dashboard" className="btn btn--primary mt-6">
        Back to dashboard
      </Link>
    </div>
  )
}
