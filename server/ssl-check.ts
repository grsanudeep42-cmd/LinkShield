/**
 * Server-side TLS certificate inspection using Node.js tls module.
 */

import tls from 'tls';

export interface ServerSSLResult {
  valid: boolean;
  protocol: string;
  issuer: string | null;
  expiryDate: string | null;
  domainMatch: boolean;
  errors: string[];
  findings: string[];
}

const hostnameMatchesCert = (hostname: string, commonName: string, subjectAltName: string): boolean => {
  const host = hostname.toLowerCase().replace(/^www\./, '');
  const cn = commonName.toLowerCase();

  if (cn === host) return true;
  if (cn.startsWith('*.') && host.endsWith(cn.slice(1))) return true;

  const sans = subjectAltName
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.startsWith('dns:'));

  return sans.some((entry) => {
    const name = entry.replace(/^dns:/, '');
    if (name === host) return true;
    if (name.startsWith('*.') && host.endsWith(name.slice(1))) return true;
    return false;
  });
};

export const checkSslCertificate = (hostname: string, port = 443): Promise<ServerSSLResult> => {
  return new Promise((resolve) => {
    const finish = (result: ServerSSLResult) => {
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(result);
    };

    const socket = tls.connect(
      {
        host: hostname,
        port,
        servername: hostname,
        rejectUnauthorized: true,
      },
      () => {
        try {
          const errors: string[] = [];
          const findings: string[] = [];
          const cert = socket.getPeerCertificate();

          if (!cert || Object.keys(cert).length === 0) {
            finish({
              valid: false,
              protocol: socket.getProtocol() || 'unknown',
              issuer: null,
              expiryDate: null,
              domainMatch: false,
              errors: ['No certificate presented by server'],
              findings: ['The server did not provide a TLS certificate.'],
            });
            return;
          }

          const issuer =
            cert.issuer?.O || cert.issuer?.CN || (cert.issuer ? String(cert.issuer) : null);

          let expiryDate: string | null = null;
          if (cert.valid_to) {
            expiryDate = new Date(cert.valid_to).toLocaleDateString();
            if (new Date(cert.valid_to) < new Date()) {
              errors.push('Invalid or expired certificate');
              findings.push(`Certificate expired on ${expiryDate}.`);
            }
          }

          const commonName = cert.subject?.CN || '';
          const subjectAltName = cert.subjectaltname || '';
          const domainMatch = hostnameMatchesCert(hostname, commonName, subjectAltName);

          if (!domainMatch) {
            errors.push('Certificate does not match the domain');
            findings.push(
              `Certificate is issued for "${commonName || subjectAltName || 'unknown'}", not "${hostname}".`
            );
          }

          finish({
            valid: errors.length === 0,
            protocol: socket.getProtocol() || 'unknown',
            issuer,
            expiryDate,
            domainMatch,
            errors,
            findings,
          });
        } catch (err) {
          finish({
            valid: false,
            protocol: 'unknown',
            issuer: null,
            expiryDate: null,
            domainMatch: false,
            errors: [err instanceof Error ? err.message : 'Certificate parse failed'],
            findings: [],
          });
        }
      }
    );

    socket.on('error', (err) => {
      finish({
        valid: false,
        protocol: 'unknown',
        issuer: null,
        expiryDate: null,
        domainMatch: false,
        errors: [`TLS connection failed: ${err.message}`],
        findings: ['Could not establish a secure connection to the server.'],
      });
    });

    socket.setTimeout(10000, () => {
      finish({
        valid: false,
        protocol: 'unknown',
        issuer: null,
        expiryDate: null,
        domainMatch: false,
        errors: ['TLS connection timed out'],
        findings: [],
      });
    });
  });
};
