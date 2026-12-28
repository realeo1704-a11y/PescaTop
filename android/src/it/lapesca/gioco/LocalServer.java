package it.lapesca.gioco;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Piccolo server che risponde solo a questo dispositivo e consegna i file del gioco. Non dipende da Android. */
final class LocalServer {
    interface Source { InputStream open(String path) throws IOException; }

    // Porta fissa: i record salvati dal browser sono legati all'indirizzo, porta compresa.
    static final int PORT = 8765, TRIES = 5;
    private final Source source;
    private final ServerSocket socket;
    private final ExecutorService pool = Executors.newFixedThreadPool(8);

    LocalServer(Source source) throws IOException {
        this.source = source;
        ServerSocket s = null;
        IOException last = null;
        for (int i = 0; i < TRIES && s == null; i++) {
            try { s = new ServerSocket(PORT + i, 64, InetAddress.getByName("127.0.0.1")); } catch (IOException e) { last = e; }
        }
        if (s == null) throw last;
        socket = s;
        Thread t = new Thread(this::accept, "la-pesca-server");
        t.setDaemon(true);
        t.start();
    }

    String url() { return "http://localhost:" + socket.getLocalPort() + "/"; }

    void close() { try { socket.close(); } catch (IOException ignored) { } pool.shutdownNow(); }

    private void accept() {
        while (!socket.isClosed()) {
            try { final Socket c = socket.accept(); pool.execute(() -> serve(c)); } catch (IOException e) { if (socket.isClosed()) return; }
        }
    }

    private void serve(Socket c) {
        try (Socket s = c) {
            s.setSoTimeout(15000);
            s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            String[] first = line(in).split(" ");
            for (int n = 0; n < 100 && !line(in).isEmpty(); n++) { /* intestazioni: non servono */ }
            if (first.length < 2) return;
            boolean head = first[0].equals("HEAD");
            if (!head && !first[0].equals("GET")) { reply(out, "405 Method Not Allowed", "text/plain", new byte[0], true); return; }
            String path = first[1].split("[?#]", 2)[0];
            path = URLDecoder.decode(path.replace("+", "%2B"), "UTF-8").replaceAll("^/+", "");
            if (path.isEmpty()) path = "index.html";
            if (path.contains("..") || path.contains("\\")) { reply(out, "403 Forbidden", "text/plain", new byte[0], true); return; }
            byte[] body;
            try (InputStream f = source.open(path)) { body = all(f); } catch (FileNotFoundException e) { reply(out, "404 Not Found", "text/plain", new byte[0], true); return; }
            reply(out, "200 OK", type(path), body, !head);
        } catch (IOException | IllegalArgumentException ignored) { /* il browser ha chiuso la connessione */ }
    }

    private static void reply(OutputStream out, String status, String type, byte[] body, boolean send) throws IOException {
        out.write(("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n").getBytes("UTF-8"));
        if (send) out.write(body);
        out.flush();
    }

    private static String line(InputStream in) throws IOException {
        StringBuilder b = new StringBuilder();
        for (int c; (c = in.read()) != -1 && c != '\n' && b.length() < 8192; ) if (c != '\r') b.append((char) c);
        return b.toString();
    }

    private static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    static String type(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1).toLowerCase(java.util.Locale.ROOT);
        switch (e) {
            case "html": return "text/html; charset=utf-8";
            case "js": return "text/javascript; charset=utf-8";
            case "json": return "application/json";
            case "webp": return "image/webp";
            case "woff2": return "font/woff2";
            default: return "application/octet-stream";
        }
    }
}
