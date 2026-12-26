import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Servidor de salas de mentira: guarda os aparelhos criados e deixa o teste disparar os eventos
const peers = vi.hoisted(() => []);
vi.mock("peerjs", () => {
  class Emitter {
    handlers = {};
    on(name, f) {
      (this.handlers[name] ??= []).push(f);
    }
    fire(name, data) {
      for (const f of this.handlers[name] || []) f(data);
    }
  }
  class Peer extends Emitter {
    disconnected = false;
    destroyed = false;
    calls = [];
    reconnects = 0;
    constructor(id, opts) {
      super();
      Object.assign(this, typeof id === "string" ? { id, opts } : { opts: id });
      peers.push(this);
    }
    connect(room) {
      const c = Object.assign(new Emitter(), { room, sent: [], open: false, peerConnection: {} });
      c.send = (m) => c.sent.push(m);
      c.close = () => (c.closed = true);
      this.calls.push(c);
      return c;
    }
    disconnect() {
      if (this.disconnected) return;
      this.disconnected = true;
      this.fire("disconnected");
    }
    reconnect() {
      this.disconnected = false;
      this.reconnects++;
    }
    destroy() {
      this.disconnect();
      this.destroyed = true;
    }
  }
  return { Peer };
});

const { NET_VERSION } = await import("../src/config.js");
const { destroyPeer, hostRoom, joinRoom, leaveOnline, openLobby } = await import("../src/online.js");
const { S } = await import("../src/state.js");
const el = (id) => document.getElementById(id);
const status = () => el("o-st").textContent;
const last = () => peers[peers.length - 1];
// Como o PeerJS avisa que o servidor de salas caiu: primeiro o erro, depois a desconexão
const drop = (p) => {
  p.fire("error", { type: "network" });
  p.disconnect();
};

beforeEach(() => {
  vi.useFakeTimers();
  window.RTCPeerConnection = class {};
  S.sound = false;
  peers.length = 0;
});
afterEach(() => {
  el("online").close();
  leaveOnline();
  destroyPeer();
  vi.useRealTimers();
});

describe("sala", () => {
  const open = () => {
    hostRoom();
    last().fire("open");
    return last();
  };
  it("sobrevive à queda do servidor de salas, com o mesmo código", () => {
    const p = open(),
      code = el("o-code").textContent;
    for (let i = 1; i <= 3; i++) {
      drop(p);
      expect(status()).toContain("Reconectando");
      vi.advanceTimersByTime(1000);
      expect(p.reconnects).toBe(i);
    }
    p.fire("open");
    expect(peers).toHaveLength(1);
    expect(p.destroyed).toBe(false);
    expect(el("o-code").textContent).toBe(code);
    expect(el("o-b").hidden).toBe(false);
    expect(status()).toContain("Esperando");
  });
  it("refaz a ligação ao voltar para o navegador", () => {
    const p = open();
    const see = (hidden) => {
      Object.defineProperty(document, "hidden", { value: hidden, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    };
    see(true);
    vi.advanceTimersByTime(30000);
    see(false);
    expect(p.reconnects).toBe(1);
    delete document.hidden;
  });
  it("cancelar não reconecta", () => {
    const p = open();
    drop(p);
    destroyPeer();
    vi.advanceTimersByTime(5000);
    expect(p.reconnects).toBe(0);
  });
  it("avisa se o servidor de salas nunca respondeu", () => {
    hostRoom();
    drop(last());
    expect(status()).toContain("Não consegui chegar ao servidor");
    expect(el("o-a").hidden).toBe(false);
  });
  it("versão diferente: o convidado também recebe o motivo", () => {
    const p = open(),
      c = p.connect("x");
    p.fire("connection", c);
    c.fire("data", { t: "hi", v: NET_VERSION - 1 });
    expect(c.sent).toContainEqual({ t: "hi", v: NET_VERSION });
    expect(status()).toContain("versões diferentes");
    expect(S.net).toBeNull();
  });
});

describe("convidado", () => {
  const join = () => {
    el("o-in").value = "ACDEF";
    joinRoom();
    last().fire("open");
    return last();
  };
  it("continua chamando até a sala aparecer e então conecta", () => {
    const p = join();
    for (let i = 1; i <= 5; i++) {
      p.fire("error", { type: "peer-unavailable" });
      expect(status()).toContain("Procurando a sala");
      vi.advanceTimersByTime(4000);
      expect(p.calls).toHaveLength(i + 1);
      expect(p.calls[i - 1].closed).toBe(true);
    }
    const c = p.calls[5];
    c.peerConnection.remoteDescription = {};
    c.fire("open");
    c.fire("data", { t: "hi", v: NET_VERSION, name: "ANA" });
    expect(S.net.names[0]).toBe("ANA");
    vi.advanceTimersByTime(60000);
    expect(p.calls).toHaveLength(6);
  });
  it("desiste depois de 1 minuto sem achar a sala", () => {
    const p = join();
    vi.advanceTimersByTime(60000);
    expect(p.destroyed).toBe(true);
    expect(status()).toContain("Sala não encontrada");
  });
  it("sala achada mas rede bloqueada: diz o motivo certo", () => {
    const p = join();
    p.calls[0].peerConnection.remoteDescription = {};
    vi.advanceTimersByTime(4000);
    expect(status()).toContain("Sala encontrada");
    vi.advanceTimersByTime(20000);
    expect(p.calls).toHaveLength(1);
    expect(status()).toContain("bloqueia");
  });
  it("versão diferente encerra a busca sem apagar o aviso", () => {
    const p = join();
    p.calls[0].fire("data", { t: "hi", v: NET_VERSION + 1 });
    vi.advanceTimersByTime(90000);
    expect(p.calls).toHaveLength(1);
    expect(status()).toContain("versões diferentes");
  });
});

describe("copiar código", () => {
  const copy = async () => {
    openLobby();
    hostRoom();
    last().fire("open");
    expect(el("o-copy").textContent).toBe("Copiar Código");
    el("o-copy").click();
    await vi.advanceTimersByTimeAsync(0);
  };
  afterEach(() => {
    delete navigator.clipboard;
    delete document.execCommand;
  });
  it("copia só o código e o botão volta ao normal", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await copy();
    expect(writeText).toHaveBeenCalledWith(el("o-code").textContent);
    expect(el("o-copy").textContent).toBe("Copiado!");
    vi.advanceTimersByTime(2000);
    expect(el("o-copy").textContent).toBe("Copiar Código");
  });
  it("sem https, copia pelo campo temporário", async () => {
    let copied;
    document.execCommand = () => {
      copied = document.activeElement.value;
      return true;
    };
    await copy();
    expect(copied).toBe(el("o-code").textContent);
    expect(el("o-copy").textContent).toBe("Copiado!");
    expect(document.querySelector("#online textarea")).toBeNull();
  });
  it("se nada funcionar, avisa", async () => {
    document.execCommand = () => false;
    await copy();
    expect(el("o-copy").textContent).toBe("Copiar Código");
    expect(status()).toContain("Não consegui copiar");
  });
});

describe("escolhas antes da sala", () => {
  it("poderes e sets vão para o convidado", () => {
    openLobby();
    el("o-p").children[1].click();
    el("o-s").children[1].click();
    hostRoom();
    last().fire("open");
    const c = last().connect("x");
    last().fire("connection", c);
    c.open = true;
    c.fire("data", { t: "hi", v: NET_VERSION, name: "ANA" });
    expect(c.sent).toContainEqual(expect.objectContaining({ t: "cfg", noPow: true, bySets: true }));
    S.noPowers = S.bySets = false;
  });
  it("quem cria escolhe o mapa antes da sala, e o convidado recebe", () => {
    openLobby();
    el("o-host").click();
    expect(peers).toHaveLength(0); // Voltar ainda é possível
    document.querySelector('[data-map="negao"]').click();
    el("mp-ok").click();
    expect(peers).toHaveLength(1);
    last().fire("open");
    const c = last().connect("x");
    last().fire("connection", c);
    c.open = true;
    c.fire("data", { t: "hi", v: NET_VERSION, name: "ANA" });
    expect(c.sent).toContainEqual(expect.objectContaining({ t: "cfg", map: "negao" }));
  });
});
