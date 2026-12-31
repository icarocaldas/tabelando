; Instalador do Tabelando TV. Instala só para o usuário atual, sem pedir administrador.
Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"
!define CHAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\TabelandoTV"
Name "Tabelando TV"
OutFile "${SAIDA}"
InstallDir "$LOCALAPPDATA\Programs\Tabelando TV"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define MUI_ICON "${ICONE}"
!define MUI_UNICON "${ICONE}"
!define MUI_WELCOMEFINISHPAGE_BITMAP "${LATERAL}"
!define MUI_WELCOMEPAGE_TEXT "Canais abertos, filmes grátis, rádios e suas listas M3U no computador.$\r$\n$\r$\nO Tabelando TV é uma versão modificada do Kodi, software livre (GPL 2.0 ou posterior). O Team Kodi e a XBMC Foundation não fazem, não apoiam e não dão suporte a este aplicativo."
!define MUI_FINISHPAGE_RUN "$INSTDIR\TabelandoTV.exe"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "PortugueseBR"
VIProductVersion "${VERSAO}.0"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "ProductName" "Tabelando TV"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileDescription" "Instalador do Tabelando TV"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "FileVersion" "${VERSAO}"
VIAddVersionKey /LANG=${LANG_PORTUGUESEBR} "LegalCopyright" "GPL-2.0-or-later"

; o programa aberto prende os arquivos; dá para saber tentando abrir o executável para escrita
!macro FECHADO un
Function ${un}Fechado
  denovo:
  IfFileExists "$INSTDIR\TabelandoTV.exe" 0 livre
  ClearErrors
  FileOpen $0 "$INSTDIR\TabelandoTV.exe" a
  IfErrors 0 fecha
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Feche o Tabelando TV para continuar." /SD IDCANCEL IDRETRY denovo
  Abort
  fecha:
  FileClose $0
  livre:
FunctionEnd
!macroend
!insertmacro FECHADO ""
!insertmacro FECHADO "un."

; a pasta é fixa e só do programa; dados e listas ficam em $APPDATA\Tabelando TV
!macro LIMPA
  RMDir /r "$INSTDIR\addons"
  RMDir /r "$INSTDIR\media"
  RMDir /r "$INSTDIR\system"
  RMDir /r "$INSTDIR\userdata"
  Delete "$INSTDIR\*.dll"
  Delete "$INSTDIR\*.jar"
  Delete "$INSTDIR\TabelandoTV.exe"
  Delete "$INSTDIR\LICENSE.md"
  Delete "$INSTDIR\privacy-policy.txt"
!macroend

Function .onInit
  ${IfNot} ${RunningX64}
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "O Tabelando TV precisa do Windows 10 ou 11 de 64 bits." /SD IDOK
    Abort
  ${EndIf}
FunctionEnd

Section
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Tabelando TV"
  Call Fechado
  !insertmacro LIMPA
  SetOutPath "$INSTDIR"
  File /r "${ORIGEM}/*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateShortCut "$SMPROGRAMS\Tabelando TV.lnk" "$INSTDIR\TabelandoTV.exe"
  CreateShortCut "$DESKTOP\Tabelando TV.lnk" "$INSTDIR\TabelandoTV.exe"
  WriteRegStr HKCU "${CHAVE}" "DisplayName" "Tabelando TV"
  WriteRegStr HKCU "${CHAVE}" "DisplayVersion" "${VERSAO}"
  WriteRegStr HKCU "${CHAVE}" "Publisher" "Tabelando"
  WriteRegStr HKCU "${CHAVE}" "DisplayIcon" "$INSTDIR\TabelandoTV.exe"
  WriteRegStr HKCU "${CHAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CHAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CHAVE}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Tabelando TV"
  Call un.Fechado
  !insertmacro LIMPA
  Delete "$INSTDIR\Desinstalar.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Tabelando TV.lnk"
  Delete "$DESKTOP\Tabelando TV.lnk"
  DeleteRegKey HKCU "${CHAVE}"
  IfFileExists "$APPDATA\Tabelando TV\*.*" 0 fim
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "Apagar também suas listas, extensões e ajustes?" /SD IDNO IDNO fim
  RMDir /r "$APPDATA\Tabelando TV"
  fim:
SectionEnd
