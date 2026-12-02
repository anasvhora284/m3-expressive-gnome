// Opens the extension's preferences without a running Shell (screenshots, quick checks):
//   gjs -m tools/prefs-preview.js
import Adw from 'gi://Adw?version=1';
import Gio from 'gi://Gio';
import GIRepository from 'gi://GIRepository';
import GLib from 'gi://GLib';

// GNOME's prefs base class needs the Shell's private typelibs.
GIRepository.Repository.prepend_search_path('/usr/lib/gnome-shell/girepository-1.0');
GIRepository.Repository.prepend_library_path('/usr/lib/gnome-shell');

Gio.resources_register(Gio.Resource.load('/usr/share/gnome-shell/org.gnome.Shell.Extensions.src.gresource'));
const dir = GLib.build_filenamev([GLib.path_get_dirname(GLib.path_get_dirname(
    GLib.filename_from_uri(import.meta.url)[0])), 'extension']);
const metadata = JSON.parse(new TextDecoder().decode(GLib.file_get_contents(`${dir}/metadata.json`)[1]));
const {default: Prefs} = await import(`file://${dir}/prefs.js`);

const app = new Adw.Application({application_id: 'io.github.anasvhora284.M3ePrefsPreview'});
app.connect('activate', () => {
    const window = new Adw.PreferencesWindow({application: app});
    new Prefs({...metadata, path: dir, dir: Gio.File.new_for_path(dir)}).fillPreferencesWindow(window);
    // M3E_PAGE=shapes|motion|apps|about opens that page.
    if (GLib.getenv('M3E_PAGE'))
        window.visible_page_name = GLib.getenv('M3E_PAGE');
    window.present();
});
app.run([]);
