#!/usr/bin/env bash
# tools/gtkshot.sh NAME CMD...: run a GTK app on a private Xvfb (no window manager) with the
# nested session's gtk.css and settings, and screenshot it. Needs tools/nested.sh running.
set -u
ROOT=/tmp/m3e-nested; name=$1; shift
Xvfb :88 -screen 0 1280x860x24 -nolisten tcp >/dev/null 2>&1 & xp=$!
sleep 1
. $ROOT/session.env
( export DISPLAY=:88 GDK_BACKEND=x11 GSK_RENDERER=cairo XDG_CONFIG_HOME=$ROOT/config XDG_DATA_HOME=$ROOT/data XDG_CACHE_HOME=$ROOT/cache XDG_STATE_HOME=$ROOT/state DBUS_SESSION_BUS_ADDRESS
  exec "$@" ) >$ROOT/gtkapp.log 2>&1 & ap=$!
sleep ${WAIT:-5}
import -display :88 -window root $ROOT/shots/$name.png
kill $ap $xp 2>/dev/null; wait $ap $xp 2>/dev/null
echo $ROOT/shots/$name.png
