// A libadwaita window with the widgets the GTK shapes touch, for screenshots:
//   gjs -m tools/gallery.js
import Adw from 'gi://Adw?version=1';
import Gtk from 'gi://Gtk?version=4.0';

const app = new Adw.Application({application_id: 'io.github.anasvhora284.M3eGallery'});
app.connect('activate', () => {
    const page = new Adw.PreferencesPage();

    const buttons = new Adw.PreferencesGroup({title: 'Buttons'});
    const row = new Gtk.Box({spacing: 8, margin_bottom: 12});
    row.append(new Gtk.Button({label: 'Save', css_classes: ['suggested-action']}));
    row.append(new Gtk.Button({label: 'Cancel'}));
    row.append(new Gtk.Button({label: 'Delete', css_classes: ['destructive-action']}));
    row.append(new Gtk.Button({icon_name: 'edit-copy-symbolic'}));
    const linked = new Gtk.Box({css_classes: ['linked']});
    ['Day', 'Week', 'Month'].forEach(l => linked.append(new Gtk.ToggleButton({label: l, active: l === 'Week'})));
    row.append(linked);
    buttons.add(row);
    const entry = new Gtk.Entry({placeholder_text: 'Search files', hexpand: true, margin_bottom: 12});
    buttons.add(entry);
    const progress = new Gtk.ProgressBar({fraction: 0.6});
    buttons.add(progress);
    page.add(buttons);

    const list = new Adw.PreferencesGroup({title: 'Settings'});
    list.add(new Adw.SwitchRow({title: 'Wi-Fi', subtitle: 'Connected to Home', active: true}));
    list.add(new Adw.SwitchRow({title: 'Bluetooth', subtitle: 'Off'}));
    const vol = new Adw.ActionRow({title: 'Volume'});
    vol.add_suffix(new Gtk.Scale({adjustment: new Gtk.Adjustment({upper: 100, value: 62}), width_request: 240, valign: Gtk.Align.CENTER}));
    list.add(vol);
    list.add(new Adw.EntryRow({title: 'Device name', text: 'my-laptop'}));
    list.add(new Adw.ComboRow({title: 'Style', model: Gtk.StringList.new(['Tonal spot', 'Vibrant', 'Expressive'])}));
    page.add(list);

    const nav = new Adw.PreferencesGroup({title: 'Navigation'});
    const sidebar = new Gtk.ListBox({css_classes: ['navigation-sidebar'], selection_mode: Gtk.SelectionMode.SINGLE});
    ['Recent', 'Starred', 'Home', 'Trash'].forEach(l => sidebar.append(new Gtk.Label({label: l, xalign: 0, margin_top: 10, margin_bottom: 10, margin_start: 10})));
    sidebar.select_row(sidebar.get_row_at_index(1));
    nav.add(sidebar);
    const checks = new Gtk.Box({spacing: 16, margin_top: 12});
    checks.append(new Gtk.CheckButton({label: 'Notify', active: true}));
    const r1 = new Gtk.CheckButton({label: 'Light', active: true});
    checks.append(r1);
    checks.append(new Gtk.CheckButton({label: 'Dark', group: r1}));
    nav.add(checks);
    page.add(nav);

    const header = new Adw.HeaderBar({title_widget: new Adw.WindowTitle({title: 'M3 Expressive', subtitle: 'GTK4 / libadwaita'})});
    header.pack_end(new Gtk.MenuButton({icon_name: 'open-menu-symbolic'}));
    const view = new Adw.ToolbarView({content: page});
    view.add_top_bar(header);
    new Adw.ApplicationWindow({application: app, content: view, default_width: 720, default_height: 1000}).present();
});
app.run([]);
