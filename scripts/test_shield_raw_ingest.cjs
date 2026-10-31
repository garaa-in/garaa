const http = require('http');
const { app } = require('../backend/dist/app');
const { prisma } = require('../backend/dist/prisma');

async function test() {
  const server = app.listen(10009);
  console.log('Test server running on port 10009');

  const sampleLogs = `
Oct 31 16:20:01 web-prod-01 sshd[14221]: Failed password for invalid user admin from 198.51.100.99 port 43922 ssh2
Oct 31 16:20:05 web-prod-01 sshd[14225]: Failed password for root from 198.51.100.99 port 43930 ssh2
Oct 31 16:20:09 web-prod-01 sshd[14230]: Failed password for root from 198.51.100.99 port 43938 ssh2
Oct 31 16:20:14 web-prod-01 sshd[14235]: Failed password for root from 198.51.100.99 port 43946 ssh2
Oct 31 16:20:19 web-prod-01 sshd[14240]: Failed password for root from 198.51.100.99 port 43954 ssh2
198.51.100.99 - - [31/Oct/2026:16:21:00 +0000] "GET /admin/users?id=1%20UNION%20SELECT%20null,password,token%20FROM%20admins-- HTTP/1.1" 500 241 "-" "sqlmap/1.6"
`;

  try {
    const postData = JSON.stringify({
      rawLogs: sampleLogs,
      host: 'web-prod-01',
      source: 'Production Syslog Test'
    });

    const res = await fetch('http://localhost:10009/api/v1/shield/logs/raw', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: postData
    });

    const data = await res.json();
    console.log('Ingestion Response Status:', res.status);
    console.log('Ingested count:', data.ingestedCount);
    console.log('Triggered incidents count:', data.triggeredIncidents ? data.triggeredIncidents.length : 0);
    if (data.triggeredIncidents && data.triggeredIncidents.length) {
      console.log('Triggered incident sample:', data.triggeredIncidents[0]);
    }

    // Now test overview
    const ovRes = await fetch('http://localhost:10009/api/v1/shield/overview');
    const ovData = await ovRes.json();
    console.log('Overview Response Status:', ovRes.status);
    console.log('Total Events in DB:', ovData.data.totalEvents);
    console.log('Threats Detected:', ovData.data.threatsDetected);
    console.log('Open Incidents:', ovData.data.openIncidentsCount);
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

test().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
