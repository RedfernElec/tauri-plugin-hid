use serde::de::DeserializeOwned;
use tauri::{
    plugin::{PluginApi, PluginHandle},
    AppHandle, Runtime,
};

use crate::models::*;

use crate::error::Error;

#[cfg(target_os = "ios")]
tauri::ios_plugin_binding!(init_plugin_hid);

// initializes the Kotlin or Swift plugin classes
pub fn init<R: Runtime, C: DeserializeOwned>(
    _app: &AppHandle<R>,
    api: PluginApi<R, C>,
) -> crate::Result<Hid<R>> {
    #[cfg(target_os = "android")]
    let handle = api.register_android_plugin("uk.redfern.tauri.plugin.hid", "HidPlugin")?;
    #[cfg(target_os = "ios")]
    let handle = api.register_ios_plugin(init_plugin_hid)?;
    Ok(Hid(handle))
}

/// Access to the hid APIs.
pub struct Hid<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Hid<R> {
    // pub fn ping(&self, payload: PingRequest) -> crate::Result<PingResponse> {
    //   self
    //     .0
    //     .run_mobile_plugin("ping", payload)
    //     .map_err(Into::into)
    // }

    pub fn enumerate(&self) -> crate::Result<Vec<HidDeviceInfo>> {
        let result = self
            .0
            .run_mobile_plugin::<EnumerateResult>("enumerate", ())
            .map_err(Error::PluginInvoke)?;
        Ok(result.devices)
    }

    pub fn open(&self, path: &str) -> crate::Result<()> {
        self.0
            .run_mobile_plugin(
                "open",
                OpenArgs {
                    path: path.to_string(),
                },
            )
            .map_err(Error::PluginInvoke)
    }

    pub fn close(&self, path: &str) -> crate::Result<()> {
        self.0
            .run_mobile_plugin(
                "close",
                CloseArgs {
                    path: path.to_string(),
                },
            )
            .map_err(Error::PluginInvoke)
    }

    pub fn read(&self, path: &str, mut timeout: i32, size: usize) -> crate::Result<Vec<u8>> {
        // For compatibility with HIDAPI
        if timeout == 0 {
            timeout = 1; 
        } else if timeout < 0 {
            timeout = 0; 
        }

        let result = self
            .0
            .run_mobile_plugin::<ReadResult>(
                "read",
                ReadArgs {
                    path: path.to_string(),
                    timeout,
                    size: Some(size), // Enviamos o tamanho solicitado para o plugin mobile
                },
            )
            .map_err(Error::PluginInvoke)?;
            
        // ... resto da lógica de conversão de bytes ...
        let data: Vec<u8> = result
            .data
            .iter()
            .map(|&byte| byte as u8)
            .collect();
        Ok(data)
    }

    pub fn write(&self, path: &str, data: &[u8]) -> crate::Result<()> {
        // Convert unsigned bytes to signed bytes for Android
        // Strip out the first byte of the data (the report ID) before sending if zero (like HIDAPI)
        let data: Vec<i8> = if !data.is_empty() && data[0] == 0 {
            data[1..].iter().map(|&byte| byte as i8).collect()
        } else {
            data.iter().map(|&byte| byte as i8).collect()
        };

        self.0
            .run_mobile_plugin(
                "write",
                WriteArgs {
                    path: path.to_string(),
                    data: data,
                },
            )
            .map_err(Error::PluginInvoke)
    }

    // TODO: Implement functions like sendReport and inputReport event to mirror webHID
    // TODO: Add support for feature reports
}
