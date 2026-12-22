#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    lockd_lib::run()
}
