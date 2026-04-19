{pkgs}: {
  deps = [
    pkgs.chromium
    pkgs.at-spi2-core
    pkgs.xorg.libXtst
    pkgs.xorg.libXScrnSaver
    pkgs.libxkbcommon
    pkgs.libdrm
    pkgs.mesa
    pkgs.alsa-lib
    pkgs.cairo
    pkgs.pango
    pkgs.xorg.libxcb
    pkgs.xorg.libXrandr
    pkgs.xorg.libXfixes
    pkgs.xorg.libXext
    pkgs.xorg.libXdamage
    pkgs.xorg.libXcomposite
    pkgs.xorg.libX11
    pkgs.expat
    pkgs.dbus
    pkgs.cups
    pkgs.atk
    pkgs.nspr
    pkgs.nss
    pkgs.glib
  ];
}
