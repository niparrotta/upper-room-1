import UIKit
import Capacitor

class ViewController: CAPBridgeViewController {

    private var bouncesObserver: NSKeyValueObservation?

    override func viewDidLoad() {
        super.viewDidLoad()
        applyFullScreen()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        applyFullScreen()
        setupNoBounce()
    }

    private func applyFullScreen() {
        let darkNavy = UIColor(red: 12/255, green: 21/255, blue: 40/255, alpha: 1.0)
        view.backgroundColor = darkNavy
        view.window?.backgroundColor = darkNavy
        webView?.backgroundColor = darkNavy
        webView?.isOpaque = false
        webView?.scrollView.backgroundColor = darkNavy
        webView?.scrollView.contentInsetAdjustmentBehavior = .never
        webView?.scrollView.indicatorStyle = .white
        disableBounces(in: view)
    }

    private func setupNoBounce() {
        guard let scrollView = webView?.scrollView else { return }
        bouncesObserver = scrollView.observe(\.bounces, options: [.new]) { sv, _ in
            if sv.bounces {
                DispatchQueue.main.async { sv.bounces = false }
            }
        }
    }

    private func disableBounces(in view: UIView) {
        if let sv = view as? UIScrollView {
            sv.bounces = false
            sv.alwaysBounceVertical = false
            sv.alwaysBounceHorizontal = false
        }
        for sub in view.subviews {
            disableBounces(in: sub)
        }
    }

    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override var prefersStatusBarHidden: Bool {
        return false
    }
}
