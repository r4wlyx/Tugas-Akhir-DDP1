import sys


def main(page):
    import flet as ft

    page.title = "Temu Kampus"
    page.padding = 0
    page.spacing = 0

    left_container = ft.Container(
        gradient=ft.LinearGradient(
            begin=ft.Alignment.TOP_LEFT,
            end=ft.Alignment.BOTTOM_RIGHT,
            colors=["#7C3AED", "#6D28D9", "#4C1D95"]
        ),
        expand=True,
    )

    right_container = ft.Container(
        bgcolor="#ffffff",
        expand=True,
    )

    layout = ft.ResponsiveRow(
        controls=[
            ft.Container(
                content=left_container,
                col={"xs": 12, "md": 9},
            ),
            ft.Container(
                content=right_container,
                col={"xs": 12, "md": 11},
            ),
        ],
        spacing=0,
        expand=True,
    )

    page.add(layout)

if __name__ == "__main__":
    if "--flet" in sys.argv:
        import flet as ft

        ft.run(main)
    else:
        from web import jalankan

        jalankan(buka_browser=True)
