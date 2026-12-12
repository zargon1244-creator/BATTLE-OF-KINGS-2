/**
 * BATTLE OF KINGS — Real-Time WebSocket Multiplayer Client
 */
window.BOK = window.BOK || {};

window.BOK.Multiplayer = (function () {
  var socket = null;
  var playerId = null;
  var roomCode = null;
  var pendingJoin = null;
  var handlers = {};

  function getWsUrl() {
    if (typeof window === 'undefined' || !window.location) return '';
    if (window.location.protocol === 'file:') return '';
    var proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + window.location.host + '/ws';
  }

  function setHandlers(nextHandlers) {
    handlers = nextHandlers || {};
  }

  function emitStatus(text, isError) {
    if (typeof handlers.onStatus === 'function') {
      handlers.onStatus(text, Boolean(isError));
    }
  }

  function send(payload) {
    if (socket && socket.readyState === 1) {
      socket.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  function ensureConnected(onReady) {
    var url = getWsUrl();
    if (!url) {
      emitStatus('Multiplayer requires the online server (not file://).', true);
      if (typeof handlers.onError === 'function') {
        handlers.onError('Offline file mode cannot connect to WebSocket rooms.');
      }
      return;
    }

    if (socket && socket.readyState === 1) {
      if (typeof onReady === 'function') onReady();
      return;
    }

    if (socket && socket.readyState === 0) {
      return;
    }

    emitStatus('Connecting to Battle of Kings Arena...', false);
    socket = new WebSocket(url);

    socket.onopen = function () {
      emitStatus('Connected. Joining room...', false);
      if (pendingJoin) {
        send({
          type: 'room:join',
          roomCode: pendingJoin.roomCode,
          playerName: pendingJoin.playerName,
          heroId: pendingJoin.heroId,
          fillBots: pendingJoin.fillBots,
          profilePlayerId: pendingJoin.profilePlayerId,
          loadout: pendingJoin.loadout,
        });
      } else if (typeof onReady === 'function') {
        onReady();
      }
    };

    socket.onmessage = function (ev) {
      var msg = null;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!msg || !msg.type) return;

      if (msg.type === 'welcome') {
        playerId = msg.playerId;
      } else if (msg.type === 'room:joined') {
        playerId = msg.playerId || playerId;
        roomCode = msg.roomCode;
        pendingJoin = null;
        emitStatus('Joined room ' + roomCode, false);
        if (typeof handlers.onJoined === 'function') {
          handlers.onJoined(msg);
        }
      } else if (msg.type === 'world:snapshot') {
        if (typeof handlers.onSnapshot === 'function') {
          handlers.onSnapshot(msg.snapshot);
        }
      } else if (msg.type === 'combat:events') {
        if (typeof handlers.onEvents === 'function') {
          handlers.onEvents(msg.events || []);
        }
      } else if (msg.type === 'room:restarted') {
        if (typeof handlers.onRestarted === 'function') {
          handlers.onRestarted(msg.snapshot);
        }
      }
    };

    socket.onerror = function () {
      emitStatus('Connection error. Please check network and retry.', true);
    };

    socket.onclose = function () {
      var wasInRoom = Boolean(roomCode);
      socket = null;
      if (wasInRoom) {
        emitStatus('Disconnected from arena server.', true);
        if (typeof handlers.onDisconnect === 'function') {
          handlers.onDisconnect();
        }
      }
    };
  }

  function connectAndJoin(opts) {
    var cleanCode = String(opts.roomCode || 'PUBLIC')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 12) || 'PUBLIC';
    pendingJoin = {
      roomCode: cleanCode,
      playerName: String(opts.playerName || 'Fighter').trim().slice(0, 16) || 'Fighter',
      heroId: opts.heroId || 'sovereign',
      fillBots: opts.fillBots !== false,
      profilePlayerId: opts.profilePlayerId || null,
      loadout: opts.loadout || null,
    };

    if (socket && socket.readyState === 1) {
      send({
        type: 'room:join',
        roomCode: pendingJoin.roomCode,
        playerName: pendingJoin.playerName,
        heroId: pendingJoin.heroId,
        fillBots: pendingJoin.fillBots,
        profilePlayerId: pendingJoin.profilePlayerId,
        loadout: pendingJoin.loadout,
      });
    } else {
      ensureConnected();
    }
  }

  function leaveRoom() {
    pendingJoin = null;
    roomCode = null;
    send({ type: 'room:leave' });
  }

  function sendInput(moveX, moveY, angle) {
    send({
      type: 'input',
      moveX: moveX,
      moveY: moveY,
      angle: angle,
    });
  }

  function sendCast(slot, angle) {
    send({
      type: 'cast',
      slot: slot,
      angle: typeof angle === 'number' ? angle : undefined,
    });
  }

  function sendUpgrade(slot) {
    send({
      type: 'upgrade',
      slot: slot,
    });
  }

  function sendRestart() {
    send({ type: 'room:restart' });
  }

  function sendToggleBots(fillBots) {
    send({ type: 'room:toggleBots', fillBots: Boolean(fillBots) });
  }

  function fetchRooms(cb) {
    if (typeof window === 'undefined' || !window.location || window.location.protocol === 'file:') {
      if (typeof cb === 'function') cb([], 'Offline mode');
      return;
    }
    fetch('/api/rooms')
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (typeof cb === 'function') cb((data && data.rooms) || [], null);
      })
      .catch(function () {
        if (typeof cb === 'function') cb([], 'Could not reach server');
      });
  }

  return {
    setHandlers: setHandlers,
    connectAndJoin: connectAndJoin,
    leaveRoom: leaveRoom,
    sendInput: sendInput,
    sendCast: sendCast,
    sendUpgrade: sendUpgrade,
    sendRestart: sendRestart,
    sendToggleBots: sendToggleBots,
    fetchRooms: fetchRooms,
    getPlayerId: function () {
      return playerId;
    },
    getRoomCode: function () {
      return roomCode;
    },
    isConnected: function () {
      return Boolean(socket && socket.readyState === 1);
    },
  };
})();
