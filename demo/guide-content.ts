export const USER_GUIDE = `
<h2>What is a Debug Report?</h2>
<p>A debug report captures your device info, app state, and recent activity to help developers fix bugs.
When something goes wrong, sending a report gives the development team the information they need
without you having to explain technical details.</p>

<h2>How to Send a Report</h2>
<ol>
  <li><strong>Find the button</strong> — Look for the "Send Debug Report" button (usually in the app's debug/info panel).</li>
  <li><strong>Tap the button</strong> — One tap is all it takes.</li>
  <li><strong>Wait for confirmation</strong> — The button will show "Collecting..." then "Uploading..." then "Sent!"</li>
  <li><strong>Note the report</strong> — If support asks, you can mention when you sent it and from which device.</li>
</ol>

<h2>What Gets Sent</h2>
<ul>
  <li><strong>Device type</strong> — iPhone, Android, or Desktop</li>
  <li><strong>Screen size</strong> — Resolution and viewport dimensions</li>
  <li><strong>Browser capabilities</strong> — WebGPU, speech, audio support</li>
  <li><strong>Recent console messages</strong> — The last 200 log messages from the app</li>
  <li><strong>Current app state</strong> — What the app was doing when you sent the report</li>
</ul>
<p><strong>Not sent:</strong> No personal data, no passwords, no location, no cookies.</p>

<h2>Where It Goes</h2>
<p>Reports are uploaded to a private cloud storage bucket (Amazon S3). Only the development team
can access them. Each report is named with the date, device type, and a random ID so the team
can find it. Reports are <strong>automatically deleted after 30 days</strong>.</p>

<h2>Troubleshooting</h2>
<ul>
  <li><strong>"Upload failed"</strong> — Check your internet connection and try again.</li>
  <li><strong>Button not visible</strong> — Toggle the Info/debug icon in the app header.</li>
  <li><strong>Still failing</strong> — The backend endpoint may not be configured yet. Contact the developer.</li>
</ul>

<h2>Privacy</h2>
<p>Reports auto-delete after 30 days. No cookies or tracking are used.
Upload requires explicit user action — there is no automatic telemetry.
You are always in control of when a report is sent.</p>
`;

export const DEVELOPER_GUIDE = `
<h2>Quick Start</h2>
<pre><code>npm install github:davidbmar/browser_mobile_debug_panel</code></pre>
<pre><code>import { DebugReportButton } from 'browser-mobile-debug-panel';

&lt;DebugReportButton config={{
  proxyUrl: 'https://your-api.execute-api.us-east-1.amazonaws.com/prod/debug-report-url',
  collectAppState: () => ({ myState: 'value' }),
  projectName: 'my-app',
}} /&gt;</code></pre>

<h2>Backend Setup</h2>
<pre><code>git clone https://github.com/davidbmar/browser_mobile_debug_panel.git
cd browser_mobile_debug_panel/infra
cp config.example.sh config.sh
# Edit config.sh with your values
./deploy.sh --setup</code></pre>
<p>The script creates an S3 bucket, Lambda function, and API Gateway. It outputs the endpoint URL
you'll use as <code>proxyUrl</code> in your app.</p>

<h2>Configuration Reference</h2>
<pre><code>interface DebugReportConfig {
  proxyUrl: string;                // Lambda endpoint URL
  collectAppState: () => Record&lt;string, unknown&gt;;  // Your app state
  projectName?: string;            // Label in S3 path (default: 'unknown')
  maxConsoleEntries?: number;      // Ring buffer size (default: 200)
}</code></pre>

<h2>Custom State Collector</h2>
<p>Write a <code>collectAppState()</code> function that returns whatever diagnostic data
is useful for debugging your specific app:</p>
<pre><code>function collectAppState() {
  return {
    // Redux store
    auth: store.getState().auth,
    // React state
    currentRoute: window.location.pathname,
    // Custom diagnostics
    wsConnected: socket.readyState === WebSocket.OPEN,
    queueLength: messageQueue.length,
  };
}</code></pre>
<p><strong>Tips:</strong> Cap arrays to a reasonable length. Omit sensitive data (tokens, passwords).
Keep the total under 500KB.</p>

<h2>Using the Hook Directly</h2>
<p>For custom UI instead of the drop-in button:</p>
<pre><code>import { useDebugReport } from 'browser-mobile-debug-panel';

function MyCustomButton() {
  const { status, sendReport } = useDebugReport(config);
  return &lt;button onClick={sendReport}&gt;{status}&lt;/button&gt;;
}</code></pre>

<h2>Styling</h2>
<p>The default button uses inline styles with no CSS dependency. Override with the
<code>className</code> prop:</p>
<pre><code>&lt;DebugReportButton config={config} className="my-custom-class" /&gt;</code></pre>
<p>When <code>className</code> is provided, all inline styles are removed so your CSS takes full control.</p>

<h2>Early Console Capture</h2>
<p>To catch boot errors before React renders:</p>
<pre><code>import { ConsoleCapture } from 'browser-mobile-debug-panel';
const capture = new ConsoleCapture(200);
capture.start();
// ... later pass capture.getEntries() to your report</code></pre>

<h2>Architecture</h2>
<p>Two-step presigned URL flow:</p>
<ol>
  <li><strong>POST</strong> to Lambda with <code>{ projectName, platform, reportId }</code></li>
  <li>Lambda generates a presigned S3 PUT URL (expires in 5 min)</li>
  <li><strong>PUT</strong> the JSON report directly to S3 using the presigned URL</li>
</ol>
<p><strong>Why presigned URLs?</strong> No AWS credentials in the browser. No Lambda payload size limits.
Direct browser-to-S3 upload.</p>

<h2>Where Reports Go</h2>
<p>S3 key structure: <code>reports/{projectName}/{YYYY-MM-DD}/{HHMMSS}-{platform}-{reportId}.json</code></p>
<pre><code># List reports
aws s3 ls s3://debug-reports-123456789/reports/ --recursive

# Download a report
aws s3 cp s3://debug-reports-123456789/reports/my-app/2026-02-09/143025-iOS-a7b3c2.json ./report.json

# Pretty-print with jq
cat report.json | jq '.browserInfo'

# Reports from a specific date
aws s3 ls s3://debug-reports-123456789/reports/my-app/2026-02-09/</code></pre>
<p>Reports auto-delete after 30 days (configurable in deploy.sh lifecycle policy).</p>

<h2>Troubleshooting</h2>
<ul>
  <li><strong>CORS errors</strong> — Check S3 bucket CORS policy and ALLOWED_ORIGIN in Lambda config</li>
  <li><strong>403 from presigned URL</strong> — Check IAM policy has s3:PutObject on the bucket</li>
  <li><strong>Button stuck on "Uploading"</strong> — Check browser network tab for failed requests</li>
  <li><strong>"proxyUrl is not configured"</strong> — Pass a valid endpoint URL in the config</li>
</ul>
`;
