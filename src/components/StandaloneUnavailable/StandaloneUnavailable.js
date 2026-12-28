import { useSharedStyles } from "../../styles/useSharedStyles";

// Full-viewport "this micro-frontend only works inside the host" screen -
// shown when an MFE is opened directly at its own dev/standalone URL instead
// of through the main app. Originally file-management-mf's local
// StandaloneFallback; centralized here so every MFE shows the identical
// page (icon, copy, spacing) via one implementation instead of each
// maintaining its own copy.
function StandaloneUnavailable({ moduleName }) {
  useSharedStyles();
  return (
    <div className="awt-sui awt-sui-standalone">
      <div>
        <svg viewBox="0 0 24 24" width="72" height="72" fill="currentColor" aria-hidden="true">
          <path d="M11 15h2v2h-2zm0-8h2v6h-2zm.99-5C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2M12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8" />
        </svg>
        <h3>404</h3>
        <h6>Page Not Available !!</h6>
        <p>
          {`The page you're trying to open isn't available here. ${moduleName} features can only be accessed from within the main application. Please go back to continue.`}
        </p>
      </div>
    </div>
  );
}

export default StandaloneUnavailable;
