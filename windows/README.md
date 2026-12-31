# Tabelando TV para Windows

Instalador para Windows 10 e 11 de 64 bits, montado a partir do Kodi 21.3 oficial. Não é um produto do Team Kodi nem da XBMC Foundation.

Extensão, menu, idioma e imagens são os mesmos do Android e vêm de `../android`. Aqui mudam também o nome do programa, o ícone e a pasta de dados (`%APPDATA%\Tabelando TV`), para não misturar com um Kodi já instalado.

## Montar

Baixe de `mirrors.kodi.tv` o `kodi-21.3-Omega-x64.exe` e o pacote de português, e rode:

    python3 windows/monta.py kodi-21.3-Omega-x64.exe resource.language.pt_br-11.0.110.zip TabelandoTV-Windows.exe

Precisa de `7z`, `makensis`, ImageMagick e do módulo `pefile`.

O instalador não tem assinatura digital, então o Windows mostra um aviso do SmartScreen. Instala só para o usuário atual, sem pedir administrador.

## Licenças

As mesmas de `android/README.md`. No `kodi.exe` só mudam o nome do aplicativo, os ícones e as informações de versão.
