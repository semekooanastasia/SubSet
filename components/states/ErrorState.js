import Icon from '../ui/Icon.js';

// S-04C: kļūdas stāvoklis.
export default function ErrorState({ error, onRetry }) {
  return (
    <div className="state-card" role="alert">
      <div className="state-badge is-error"><Icon name="cloud-off" size={36} /></div>
      <h2 className="state-title">Couldn’t load your subscriptions</h2>
      <p className="state-text">
        {error?.isNetwork
          ? 'No connection to the server — check that the mock server is running with npm run mock.'
          : error?.message || 'Unknown error.'}
      </p>
      <button type="button" className="btn btn-primary btn-block" onClick={onRetry}>Try again</button>
      <p className="state-code">Error code: {error?.code || 'UNKNOWN'}</p>
    </div>
  );
}
