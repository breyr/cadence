use std::ffi::OsString;
use std::path::PathBuf;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct AppPaths {
    pub config_dir: PathBuf,
    pub data_dir: PathBuf,
}

impl AppPaths {
    pub fn from_roots(config_root: impl Into<PathBuf>, data_root: impl Into<PathBuf>) -> Self {
        Self {
            config_dir: config_root.into().join("cadence"),
            data_dir: data_root.into().join("cadence"),
        }
    }

    pub fn resolve() -> Result<Self, String> {
        Self::resolve_with_env(
            std::env::var_os("XDG_CONFIG_HOME"),
            std::env::var_os("XDG_DATA_HOME"),
            dirs::config_dir(),
            dirs::data_dir(),
        )
    }

    pub fn resolve_with_env(
        xdg_config_home: Option<OsString>,
        xdg_data_home: Option<OsString>,
        fallback_config: Option<PathBuf>,
        fallback_data: Option<PathBuf>,
    ) -> Result<Self, String> {
        let config_root = non_empty_path(xdg_config_home)
            .or(fallback_config)
            .ok_or_else(|| "could not resolve config directory".to_string())?;
        let data_root = non_empty_path(xdg_data_home)
            .or(fallback_data)
            .ok_or_else(|| "could not resolve data directory".to_string())?;
        Ok(Self::from_roots(config_root, data_root))
    }

    pub fn config_file(&self) -> PathBuf {
        self.config_dir.join("config.toml")
    }

    pub fn theme_css_file(&self) -> PathBuf {
        self.config_dir.join("theme.css")
    }

    pub fn ui_state_file(&self) -> PathBuf {
        self.data_dir.join("state.json")
    }

    pub fn recovery_file(&self) -> PathBuf {
        self.data_dir.join("recovery").join("current.json")
    }
}

fn non_empty_path(var: Option<OsString>) -> Option<PathBuf> {
    var.filter(|value| !value.is_empty()).map(PathBuf::from)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn builds_cadence_subdirectories_from_roots() {
        let paths = AppPaths::from_roots("/tmp/cfg", "/tmp/data");

        assert_eq!(paths.config_dir, PathBuf::from("/tmp/cfg/cadence"));
        assert_eq!(paths.data_dir, PathBuf::from("/tmp/data/cadence"));
        assert_eq!(paths.config_file(), PathBuf::from("/tmp/cfg/cadence/config.toml"));
        assert_eq!(paths.theme_css_file(), PathBuf::from("/tmp/cfg/cadence/theme.css"));
        assert_eq!(paths.ui_state_file(), PathBuf::from("/tmp/data/cadence/state.json"));
        assert_eq!(
            paths.recovery_file(),
            PathBuf::from("/tmp/data/cadence/recovery/current.json")
        );
    }

    #[test]
    fn prefers_non_empty_xdg_env_vars_over_fallbacks() {
        let paths = AppPaths::resolve_with_env(
            Some(OsString::from("/custom/config")),
            Some(OsString::from("/custom/data")),
            Some(PathBuf::from("/fallback/config")),
            Some(PathBuf::from("/fallback/data")),
        )
        .expect("should resolve with XDG overrides");

        assert_eq!(paths.config_dir, PathBuf::from("/custom/config/cadence"));
        assert_eq!(paths.data_dir, PathBuf::from("/custom/data/cadence"));
    }

    #[test]
    fn falls_back_when_xdg_env_vars_are_missing_or_empty() {
        let paths = AppPaths::resolve_with_env(
            Some(OsString::from("")),
            None,
            Some(PathBuf::from("/fallback/config")),
            Some(PathBuf::from("/fallback/data")),
        )
        .expect("should fall back when XDG vars are empty or missing");

        assert_eq!(paths.config_dir, PathBuf::from("/fallback/config/cadence"));
        assert_eq!(paths.data_dir, PathBuf::from("/fallback/data/cadence"));
    }

    #[test]
    fn returns_error_when_config_dir_cannot_be_resolved() {
        let result = AppPaths::resolve_with_env(
            None,
            Some(OsString::from("/custom/data")),
            None,
            Some(PathBuf::from("/fallback/data")),
        );

        assert!(result.is_err());
    }

    #[test]
    fn returns_error_when_data_dir_cannot_be_resolved() {
        let result = AppPaths::resolve_with_env(
            Some(OsString::from("/custom/config")),
            None,
            Some(PathBuf::from("/fallback/config")),
            None,
        );

        assert!(result.is_err());
    }
}
