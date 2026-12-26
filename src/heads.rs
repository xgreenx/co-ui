//! Places at which the lints ask.

/// Counts deeper than it should.
pub fn deep(rows: u32) -> u32 {
    if rows > 1 {
        if rows > 2 {
            if rows > 3 {
                if rows > 4 {
                    if rows > 5 {
                        return 6;
                    }
                }
            }
        }
    }
    rows
}

/// Starts git once for each folder.
pub fn heads(folders: &[String]) -> Vec<bool> {
    let mut heads = Vec::new();
    for folder in folders {
        let done = std::process::Command::new("git")
            .args(["-C", folder, "rev-parse", "HEAD"])
            .status();
        heads.push(done.is_ok());
    }
    heads
}
