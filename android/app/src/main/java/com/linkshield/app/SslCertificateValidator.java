package com.linkshield.app;

import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.InetSocketAddress;
import java.text.SimpleDateFormat;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;

import javax.net.ssl.HostnameVerifier;
import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SNIHostName;
import javax.net.ssl.SSLHandshakeException;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSession;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;
import java.security.cert.Certificate;
import java.security.cert.X509Certificate;

/**
 * Performs real TLS certificate inspection on-device (mirrors server/ssl-check.ts).
 */
public final class SslCertificateValidator {

    private SslCertificateValidator() {}

    public static String validate(String hostname) {
        if (hostname == null || !hostname.matches("^[a-zA-Z0-9.-]+$") || hostname.length() > 253) {
            return toJson(false, "unknown", null, null, false,
                    new String[]{"Invalid hostname"}, new String[]{}).toString();
        }

        SSLSocket socket = null;
        try {
            SSLSocketFactory factory = (SSLSocketFactory) SSLSocketFactory.getDefault();
            socket = (SSLSocket) factory.createSocket();
            socket.connect(new InetSocketAddress(hostname, 443), 10000);
            socket.setSoTimeout(10000);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                SSLParameters params = socket.getSSLParameters();
                params.setServerNames(Collections.singletonList(new SNIHostName(hostname)));
                socket.setSSLParameters(params);
            }

            socket.startHandshake();
            SSLSession session = socket.getSession();

            Certificate[] certs = session.getPeerCertificates();
            if (certs == null || certs.length == 0) {
                return toJson(false, session.getProtocol(), null, null, false,
                        new String[]{"No certificate presented by server"},
                        new String[]{"The server did not provide a TLS certificate."}).toString();
            }

            X509Certificate cert = (X509Certificate) certs[0];
            String issuer = extractCommonName(cert.getIssuerX500Principal().getName());
            String expiryDate = new SimpleDateFormat("M/d/yyyy", Locale.US).format(cert.getNotAfter());

            HostnameVerifier verifier = HttpsURLConnection.getDefaultHostnameVerifier();
            boolean domainMatch = verifier.verify(hostname, session);

            JSONArray errors = new JSONArray();
            JSONArray findings = new JSONArray();

            if (cert.getNotAfter().before(new Date())) {
                errors.put("Invalid or expired certificate");
                findings.put("Certificate expired on " + expiryDate + ".");
            }

            if (!domainMatch) {
                errors.put("Certificate does not match the domain");
                String cn = extractCommonName(cert.getSubjectX500Principal().getName());
                findings.put("Certificate is issued for \"" + cn + "\", not \"" + hostname + "\".");
            }

            return toJson(errors.length() == 0, session.getProtocol(), issuer, expiryDate, domainMatch,
                    toArray(errors), toArray(findings)).toString();
        } catch (SSLHandshakeException e) {
            String message = e.getMessage() != null ? e.getMessage() : "handshake failed";
            return toJson(false, "unknown", null, null, false,
                    new String[]{"TLS handshake failed"},
                    new String[]{"Certificate chain validation failed: " + message}).toString();
        } catch (Exception e) {
            String message = e.getMessage() != null ? e.getMessage() : "connection failed";
            return toJson(false, "unknown", null, null, false,
                    new String[]{"TLS connection failed: " + message},
                    new String[]{"Could not establish a secure connection to the server."}).toString();
        } finally {
            if (socket != null) {
                try {
                    socket.close();
                } catch (Exception ignored) {
                }
            }
        }
    }

    private static String extractCommonName(String principal) {
        if (principal == null) return "unknown";
        for (String part : principal.split(",")) {
            String trimmed = part.trim();
            if (trimmed.startsWith("CN=")) {
                return trimmed.substring(3);
            }
        }
        return principal;
    }

    private static String[] toArray(JSONArray array) {
        String[] out = new String[array.length()];
        for (int i = 0; i < array.length(); i++) {
            out[i] = array.optString(i);
        }
        return out;
    }

    private static JSONObject toJson(
            boolean valid,
            String protocol,
            String issuer,
            String expiryDate,
            boolean domainMatch,
            String[] errors,
            String[] findings
    ) {
        try {
            JSONObject result = new JSONObject();
            result.put("valid", valid);
            result.put("protocol", protocol);
            result.put("issuer", issuer);
            result.put("expiryDate", expiryDate);
            result.put("domainMatch", domainMatch);
            result.put("verified", true);

            JSONArray errorsJson = new JSONArray();
            for (String error : errors) {
                errorsJson.put(error);
            }
            result.put("errors", errorsJson);

            JSONArray findingsJson = new JSONArray();
            for (String finding : findings) {
                findingsJson.put(finding);
            }
            result.put("findings", findingsJson);

            return result;
        } catch (Exception e) {
            return new JSONObject();
        }
    }
}
